# XR Scanner

The static site in this directory reconstructs a triangle mesh from WebXR depth and camera poses while recording. A synthetic chair runs through the same worker on first load. The chair shows what the pipeline does with simulated measurements. It is not a recorded phone scan.

## Run the site

Serve `index.html`, `style.css` and the entire `build/` directory together. They work under a subpath such as `/xrscanner/`. The compiled files are included for static hosting. Rebuild them after changing TypeScript, HTML or CSS. The header and browser tab show the running version. Under **Test recording**, the build ID identifies the exact client. New recordings and measurement reports include both values.

`npm run build` advances the patch version when the deployable content changes. Identical builds keep the same number. Include `index.html`, `build/version.json` and the compiled files in the same commit. The app, worker, shared code and styles use matching cache keys. If a browser still shows an old version after deployment, reload the page after saving your recording. Processing stays local. Only the optional photo recording mode requests raw camera access.

For development use Node 24 and npm. Run `npm ci`, `npm run build`, `npm test`, `npm run benchmark` and `npm start`. The development server listens on [this computer](http://127.0.0.1:4173/xrscanner/) only. You can choose a port with `node serve.mjs 4174`.

For capture, open the site over HTTPS in Android Chrome on a device with Google Play Services for AR, WebXR CPU depth and DOM overlays. A computer's loopback URL is local to that computer. If you already have an authorized USB debugging connection and Android platform tools, `adb reverse tcp:4173 tcp:4173` forwards the default preview port. Then visit `http://localhost:4173/xrscanner/` in Chrome on the connected phone. Remove that forwarding with `adb reverse --remove tcp:4173` when done. A plain HTTP LAN URL generally cannot start WebXR.

## First Galaxy S24+ check

1. Measure the width of a rigid box with a tape. Set it in front of a wall. Leave the floor out of view for the first pass. Add a chair and an open doorway to later trials.
2. Keep the 20 mm grid and 3 m maximum depth for the first run. Under **Test recording**, select **Model + depth, poses & photos**. Choose **Model + depth & poses** for a test without images. The default **Model only** keeps no replay recording.
3. Tap **Record**, grant any required browser permissions and move sideways slowly, about 1–2 m from the box. **Depth** is the browser's center reading. **Map** estimates that distance from existing geometry before the latest observation is added. Neither number is an independent physical reference.
4. Tap **Mark pass** after the first sweep. If you skip this, the app keeps an early snapshot automatically once it has at least eight accepted views and a mesh. Move around the box and back to the starting corner. Check whether the edge appears twice. Toggle the overlay to see the camera clearly.
5. Tap **Stop**. In the viewer, choose **Measure distance**, zoom in and tap two identifiable corners. Enter the taped width in centimeters. Check the same span in **First pass** and **Latest**, picking the corners again. The reference value never calibrates or changes the model. Repeat each pick to estimate user placement error.
6. **Points** shows the accumulated mesh vertices. **Raw** shows samples from the most recent integrated depth frame. **Support** colors the mesh by accumulated view count. A large count or small spread can coexist with a systematic error. Look for missing chair legs, closed gaps and false geometry as well as dimension errors.
7. Check **Frames** before leaving. Play or scrub the timestamped photos alongside the depth map. **Depth** shows the WebXR input. **Model** renders the selected mesh from the recorded camera position. **Difference** uses mint for agreement within 10 cm, orange for nearer geometry and blue for farther geometry. Beyond 30 cm, nearer turns red and farther turns purple. Gray indicates missing geometry and black indicates missing or out-of-range sensor data. Tap either image to see the distances and signed difference. A replay in progress uses a snapshot taken when Frames opens. The frame comparison includes views used to reconstruct the model. For independent input frames use the withheld-view check below. Check that the top of the chair is at the same end of both images. Record actual dimensions, phone model and visible problems under **Scene notes**. Tap **Save ZIP** while the recording is still open. The GLB and stand-alone measurement report have separate download buttons.
8. On a laptop select **Open file** and choose the original ZIP or a legacy XRD1 `.xrscan`. Opening restores the recorded settings for a ZIP. After the first run, change the fusion method in settings and tap **Replay**. **Loop replay** repeats reconstruction with a fresh map on every pass. **Stop replay** freezes the current partial result. The frame viewer follows recorded time independently of reconstruction speed.

The report records signed length errors, endpoint coordinates, local depth disagreement, view counts, update latency, and pairs of center depths. The WebXR sampling check compares direct buffer reads with the browser's lookup at nine locations. That check can reveal indexing or unit errors. It cannot verify the sensor's physical accuracy.

## Automatic surfaces and close-ups

The default multi-view method looks for flat horizontal patches and vertical faces during capture and replay. It can detect more than one height and independent wall directions. Only compatible rays near observed patches are adjusted. No room dimensions, scene notes or tape references enter the reconstruction. A cabinet face can still look like a wall, and a shallow slope in noisy depth can look level.

For small objects, keep part of the floor or tabletop visible. Move around several sides and vary the camera height. Include a low view through any openings. A sequence looking straight down may give very little information about the sides. Photos help when the depth sensor blends an edge into its background.

At Stop or after a complete replay, the scanner looks for a compact subject above a well-supported plane. When enough angles agree, it reconstructs a connected subject in a finer local grid. The viewer isolates the result. **Show scene** restores the whole scan and **Show subject** isolates it again. The displayed detail grid is the sample spacing. It does not imply that level of accuracy. Export includes separate **Subject** and **Surroundings** meshes at the same world coordinates in one GLB. Raw samples and First pass remain available for comparison.

This local mesh estimates the surface from silhouettes. It may round a rim, bridge a narrow gap or miss a concavity. Its underside is inferred at the support plane. The app marks measurements on this estimate and omits the depth spread there. If the evidence is insufficient, it keeps the ordinary depth mesh. Replay can use more frames than the phone processed live and can also refine the support height from surface texture.

## Replaying a scan after tracking loss

Open the ZIP. If tracking broke, **Tracking section** offers separate reconstructions. **Auto** starts with the section covering the most independently supported 10 cm grid locations. The section number and frame IDs appear under the selector. Choose a different section and press **Replay** to inspect another sweep. **All frames** restores the original live alignment checks and can stall at the first tracking interruption. The ZIP retains the entire recording. **Frames** shows sensor depth alone outside the selected section because its poses may be in another coordinate system.

Live capture still freezes the map when it loses alignment. Save the ZIP to recover later sections in replay. There is no automatic registration between sections or recordings.

## Recording a useful comparison

For the stool test, make one 20–40 second sweep across the top, both front legs and the gap under the seat. Move sideways, descend slowly and return to your first angle. Include some surrounding clutter. Keep the object still. A taped seat width and height make the capture much more useful for checking scale. No floor selection or manual calibration is required.

- Recording samples at most about 10 times a second when the browser supplies valid poses and depth. The ZIP retains the original WebXR depth bytes including unknowns and values outside the chosen mapping range. This is the data exposed to the app, which may already have been smoothed by the device.
- **Model + depth, poses & photos** requires [WebXR camera access](https://immersive-web.github.io/raw-camera-access/). Once positive depth arrives, the camera samples at up to four JPEGs per second, with a 512 px long edge and no audio. Only one photo can be in flight. Playback follows the paired images and their timestamps. Scrubbing can inspect every depth frame. Each photo and its paired depth use the same XR frame. Physical sensor latency and calibration may still differ.
- Photo sessions use a single WebGL base layer and async pixel readback. This avoids a path implicated in [Android camera crashes](https://github.com/mrdoob/three.js/issues/33404). Camera setup, readback and JPEG failures stop recording with an error. Any partial ZIP records the reason in `info.failure`. If the browser kills the tab, reload the same tab to check the last phase stored in session storage. That diagnostic contains no photos or depth and depends on the browser preserving the tab's storage.
- The buffer holds up to 192 MiB of sample data or 2,400 frames. **Full** means only the beginning of the scan was saved. Depth-only mapping can continue after that. Photo mode stops at the limit. If the mesh reaches its own limit first, a test recording can continue collecting frames. Save before closing or reloading. The buffer is temporary and creating the ZIP uses additional memory.
- Keep recordings outside the public site tree. They can contain identifying images, room geometry, motion, browser information and private notes. Review before sharing. The app does not upload them.

## Analysis without the viewer

The ZIP uses standard stored entries. Start with `summary.json` and the labeled `overview.jpg` when available. They point to useful frame IDs without loading the complete sequence. The archive's `README.md` includes the coordinate conventions, units and a NumPy example. `manifest.json` contains settings, live diagnostics, interruptions and any notes. Each `frames.jsonl` row identifies an original `depth/*.bin` and an optional `rgb/*.jpg`, with timestamps, projection, camera-to-world pose, depth transform, scale and live processing outcome. For a test with no confirmed mesh, the input data is still useful.

After `npm ci`, run these commands with Node 24 in this directory.

```sh
node tools/replay.mjs recording.zip
node tools/replay.mjs recording.zip --submitted --method=multi --glb=review.glb
node tools/replay.mjs recording.zip --method=multi --holdout
```

The first command prints a JSON comparison of simple, previous weighted and multi-view fusion on identical inputs. The second filters to frames submitted to the phone worker and writes a new GLB. A submitted frame can be unfinished at Stop. The viewer includes frames skipped live while the worker was busy. The CLI flags large center-depth disagreements for inspection. A discrepancy could indicate an occlusion, motion, an incorrect pose or a depth error. Check the photos and tape references before drawing conclusions.

### Compare tracking sections

```sh
node tools/replay.mjs recording.zip --method=multi --section=auto
node tools/replay.mjs recording.zip --method=multi --section=1 --holdout --past-only
node tools/replay.mjs recording.zip --method=multi --section=1 --holdout
node tools/replay.mjs recording.zip --method=multi --section=1 --glb=scan.glb
```

The JSON lists one-based sections with zero-based frame IDs and exclusive end bounds. Auto uses the whole sequence if uninterrupted. The CLI defaults to all frames for `--submitted`. Use `--section=all` for the previous full recording replay. Use `--past-only` on a numbered section to disable the extra reference views. Fix the section and holdout offset for comparisons. Auto can choose a different section when inputs change. Withheld depths and paired photos are excluded from reconstruction. Photo tracks are scored only inside the chosen section. The `surfaces` and `detail` fields report the planes and any locally refined mesh. Browser and CLI JPEG decoders may differ slightly.

### Check a reconstruction against withheld views

The third command skips every seventh input during fusion and renders the final triangles from the skipped poses. The default skips frame IDs 6, 13, 20 and so on. Use `--holdout=2` to skip IDs 2, 9, 16 and so on. Evaluation begins after two in-range inputs. It compares the nearest visible mesh depth at each sampled ray to a valid in-range measurement. The test samples a grid of up to 96 pixels per side with the original projection and depth UV transform.

- `within2cmPct`, `within5cmPct` and `within10cmPct` include missing geometry in the denominator. Check `coveragePct` alongside them.
- `patchBytes` totals the mesh position and support buffers produced over the replay. Use it to compare worker traffic on the same scan. It excludes raw point previews and message overhead and does not measure peak memory.
- `nearerOver10cmPct` flags possible false foreground. `fartherOver10cmPct` flags surfaces that may have holes or be too far away. Both count percentages of all valid sampled rays.
- Absolute error percentiles cover rays that hit the mesh. No intersections give null errors. `worstFrames` ranks low agreement for inspection.
- `over30cmPct` and `over50cmPct` count large disagreements as a share of all valid reference rays. Check `missingOrOver30cmPct` too, since removing a bad surface can just leave a hole. `mostLargeErrors` identifies the four frames with the most discrepancies over 30 cm and separates nearer and farther hits.
- Adjacent phone depth frames can share systematic errors and smoothing. This test measures internal consistency. Independent physical dimensions are still needed to check scale. Compare methods with the same offset and settings. Omit `--holdout` when exporting the complete model.

### Check a reconstruction against photo features

For a local, trusted ZIP with photos, install NumPy and OpenCV in a Python 3.11+ environment. This optional diagnostic runs on the laptop. Its feature tracks can share photos with close-up reconstruction, so use physical measurements to check accuracy independently.

```sh
python -m pip install numpy opencv-python-headless
python tools/photo_tracks.py recording.zip tracks.json
node tools/replay.mjs recording.zip --method=multi --tracks=tracks.json
```

Keep the output under `tests/export/` with the recording. The extractor creates a new file and refuses to overwrite an existing one. The replay tool checks the ZIP's SHA-256 against the track file before evaluation. Each sample stores the middle photo's pixel coordinates measured from the top left and the triangulated camera-axis depth in meters.

The extractor matches SIFT features around a three-photo cycle using up to three neighboring photos on either side. It estimates each point using only images, recorded poses and projection matrices. All three cameras must see it in front of them. The outer rays must span at least 6 degrees and all three reprojection errors must be under 1.25 pixels. The widest surviving angle wins per middle pixel.

`results[].photos` compares the raw sensor and the final mesh against the same sparse references. Frames without any usable sensor readings are excluded. Individual missing samples still count against agreement. Photo evaluation uses all qualifying photos, even with `--holdout`, which excludes paired frames from reconstruction and uses their depths for a separate metric. These samples favor textured surfaces, can repeat the same feature and share pose errors with the mesh. They cannot establish true scale or guarantee quality on blank walls.

### Compare a pretrained foreground model

The browser learns foreground and background colors from each close-up scan locally. For an offline comparison with [U²-NetP](https://github.com/xuebinqin/U-2-Net), download the [tested ONNX weights](https://github.com/danielgatis/rembg/releases/download/v0.0.0/u2netp.onnx) separately. Use a trusted recording and the same Python environment as for photo tracks.

```sh
python tools/segment.py recording.zip u2netp.onnx masks.json
node tools/replay.mjs recording.zip --method=multi --glb=local.glb
node tools/replay.mjs recording.zip --method=multi --masks=masks.json --glb=hybrid.glb
```

The script checks the model checksum, processes each image independently and creates a new file. Keep masks private alongside the recording. Replay checks the recording hash and uses only masks for the selected reconstruction views. A mask needs more than 50% intersection over union with the projected subject. Other views keep their local color estimates. In `results[].detail`, `appearance` reports `initial`, `local` or `hybrid` for the selected mesh. For an accepted refinement, `modelViews` counts overlapping masks. Neither weights nor Python are required for normal scanning.

Compare projected outlines on withheld photos, opening visibility and height percentiles over a fixed area. Repeat with groups of adjacent frames withheld to check sensitivity to viewing direction. An accurate peak can coexist with a tilted surface. The pretrained model predicts image saliency and can fill a real opening or select nearby clutter. Learned depth fusion, as in [RoutedFusion](https://openaccess.thecvf.com/content_CVPR_2020/papers/Weder_RoutedFusion_Learning_Real-Time_Depth_Map_Fusion_CVPR_2020_paper.pdf), addresses a different source of error.

## How it works

- `src/frame.ts` copies depth within the XR frame, applies the browser's coordinate transform, and handles legacy recordings. `src/recording.ts` manages the ZIP, with photo capture in `src/camera.ts` and previews in `src/review.ts`.
- `src/fusion.ts` holds a sparse grid of 8 × 8 × 8 sample blocks. It integrates signed distances near surfaces and meshes changed cells with Marching Cubes. On continuous surfaces the camera-facing side gets a slightly wider band of low-weight positive distances. When a clipped reading in this band conflicts with an existing negative distance, its weight decreases with the disagreement. This slows erosion of thin edges while allowing persistent new measurements to move them.
- Multi-view mode checks up to six unmasked views, newest first. It keeps the two latest observations and spaces older ones at least 18 cm apart. A new measurement with no support is withheld when a previous ray passes through it or a nearer surface covers the current line of sight. When a contradiction precedes two matching views, samples between a nearer and farther neighbor may represent a blurred edge and are also withheld. A repeat within 15 mm in the latest view can help establish real foreground.
- Clearing takes three to twelve unobstructed contradictions for gaps of at least 50 cm. For smaller gaps, a surface with at least six observations and under 15 mm of residual spread can require up to 36 clear views. Other surfaces need at most 24. This helps protect rails during a sweep past their ends, but moved objects can take longer to disappear. At a depth discontinuity, all nine filtered measurements in a 3 × 3 neighborhood must clear the old surface.
- A background point can land one pixel inside an old silhouette when projected into a previous image. If two of the four adjacent pixels agree with the point within 15 mm, that image counts as one supporting view.
- A disputed reading never adds geometry. For surfaces with up to eight observations it can continue clearing if an accepted reading already started the process and all nine raw depths are in range and more than 75 cm behind the surface.
- A second check reopens gaps that look blocked even after scanning from both sides. For a sample supported by six or more observations, all nine raw depths must pass more than 50 cm behind it to count as a contradiction. Ten outstanding contradictions and views from opposing directions suppress triangles that use that sample. The direction check looks for opposite signs along the same world axis with both direction components above 0.75 in magnitude. This requires at least 97 degrees of separation and can miss diagonal sweeps.
- Suppression keeps the underlying distance available for recovery. Each new integrated observation cancels one contradiction. The counter saturates at 15 and reaching zero resets the directions. Ordinary clearing also resets this evidence. Consistently biased depth can still remove real thin structures or leave false surfaces.
- Complete cells require at least two observations per corner. In multi-view mode, a cell with one or two missing corners can still contribute triangles if each remaining corner has at least six observations. Every edge used for interpolation must have both endpoints measured. The scanner leaves the unobserved part open.
- Mesh updates follow block boundaries. An interior sample changes only its own block. A sample on a shared face, edge or corner can also update one, three or seven neighboring blocks.
- `src/worker.ts` isolates reconstruction. The app skips incoming work while busy. Stop ends capture and allows a final local refinement. Saving a GLB serializes the selected pass.
- `src/sections.ts` splits recorded poses at interruptions, gaps over 1.8 s and translation steps over 45 cm. A selected section uses up to 32 reference frames from both directions in time. Three or more rays from cameras over 12 cm away passing through a proposed point can veto it when they outnumber agreements by more than two to one. Three agreements protect the point. Closer occluders abstain.
- `src/surfaces.ts` estimates planes from broad depth neighborhoods. Fits require repeated spatial support in 15 cm tiles across multiple views. The algorithm projects compatible samples along their original rays. Unknown depths stay unknown. Plane-guided fusion can use seven corners with three observations each, choosing the Marching Cubes case with more fully measured triangles.
- `src/reference.ts` samples up to 64 paired photos on close scans with a 16 MiB budget for depth, quantized color and luminance. During replay it compares texture across camera pairs at candidate support heights within 32 mm of the depth estimate. It requires a consensus of well-correlated pairs. Untextured surfaces keep their depth estimate.
- `src/appearance.ts` projects the first subject mesh into the paired photos. It pools color histograms across the scan and gives extra weight to each view's own lighting. A second reconstruction blends those estimates with the original votes. Acceptance requires a matching grid origin, support height, spacing and Euler characteristic, plus stronger brightness contrast across the projected edges in a majority of views and on average. This can reject a valid repair when the initial mesh missed an opening. The contrast check reuses the input photos and cannot establish metric accuracy.
- `src/detail.ts` uses raised depth and per-view foreground and background color distributions to estimate occupancy. It caps votes by direction, requires support from several sides and extracts a surface net on a bounded local grid. The foreground replaces coarse triangles only around its footprint. The global grid and sensor recording are unchanged.
- GLB export indexes identical vertex coordinates across patches and computes shared normals. This preserves triangle positions without welding across nearby but distinct surfaces. The result can still have holes or disconnected components.
- `src/viewer.ts`, `src/model.ts` and `src/app.ts` handle presentation, picking, file export, recording and replay.
- `tests/benchmark.mjs` compares two methods on identical, deterministic simulated depth frames. The camera poses are exact. The benchmark excludes phantom geometry from wall error and reports phantom vertices separately so a low error cannot hide them.
- `tests/stool.test.mjs` injects a three-frame depth error through a synthetic seat and checks both the empty region and retained surfaces. The scene is inspired by the phone video. Its dimensions and poses are simulated.
- `tests/geometry.test.mjs` mixes foreground and background depth with a changing bias. It checks the resulting mesh against clean rays at twelve unseen camera positions and verifies that incremental patches match a complete remesh at four points in the scan.

### Method selection

The scanner keeps a signed-distance grid and uses Marching Cubes for the scene, a combination also used in [Open3D](https://www.open3d.org/html/tutorial/t_reconstruction_system/integration.html). At shallow viewing angles a grid step can span the whole depth band. Multi-view fusion uses perpendicular distance on plane-supported rays within four truncation bands of the reported surface. This helps join neighboring triangles on slanted views of a wall. Close-ups use a surface net to connect cells around each occupancy transition. Both paths export indexed triangles. [2D Gaussian Splatting](https://arxiv.org/abs/2403.17888) is an image-based alternative for rendering and reconstruction. The current pipeline also has to work with depth-only captures and produce directly measurable GLBs.

The section approach is informed by the use of separate maps in [InfiniTAM](https://www.robots.ox.ac.uk/~lav/Papers/prisacariu_etal_arxiv2017/prisacariu_etal_arxiv2017.pdf#page=17). [ARCore's pose documentation](https://developers.google.com/ar/reference/java/com/google/ar/core/Pose) describes how world coordinates can change as tracking improves. This scanner keeps sections separate and leaves global registration for future work.

The visibility checks adapt the distinction between support, occlusion and free space in [V-FUSE](https://openaccess.thecvf.com/content/ICCV2023/papers/Burgdorfer_V-FUSE_Volumetric_Depth_Map_Fusion_with_Long-Range_Constraints_ICCV_2023_paper.pdf) to a small rolling window with deterministic rules. In local phone replays, widening both sides of the distance band increased false foreground. Rejecting discontinuities outright removed too much geometry. The selected rule runs during capture without inference or a processing pass after Stop.

For further image-assisted refinement, [MetricTrail](https://arxiv.org/abs/2611.07555) explores local optimization with metric depth and image correspondences. Independent validation would require separate reference features and photos.

## Limits of this build

The initial targets are nearby static surfaces and short scans. The default map stops at 4,800 allocated blocks or around 400,000 triangles to preserve export headroom. Smaller grid spacing increases memory use. When the sensor starts with empty or out-of-range frames, mapping waits for three consecutive depth comparisons to agree. A depth mismatch with continuous poses withholds the frame. After three such mismatches, two renewed matches with the existing mesh allow scanning to resume. Pose jumps and tracking interruptions pause updates until multiple views agree with differently oriented surfaces. If tracking does not recover near a known corner, stop and export the partial scan. There is no global correction for gradual drift.

Device accuracy, performance under sustained load, and the provisional ±10 cm room benchmark still require phone tests. This build compares geometry methods. Learned depth refinement, texture mapping, editable selection boxes and large-area mapping remain later work.

ZIP support uses [zip.js under BSD-3-Clause](build/ZIP-LICENSE.txt). Three.js and its included add-ons are distributed under the [MIT license](build/THREE-LICENSE.txt).
