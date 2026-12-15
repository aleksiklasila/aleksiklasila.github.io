# XR Scanner

The static site in this directory reconstructs a triangle mesh from WebXR depth and camera poses while recording. A synthetic chair runs through the same worker on first load. The chair shows what the pipeline does with simulated measurements. It is not a recorded phone scan.

## Run the site

Serve `index.html`, `style.css` and the entire `build/` directory together. They work under a subpath such as `/xrscanner/`. The compiled files are included for static hosting. Rebuild them after changing TypeScript. Processing stays local. Only the optional photo recording mode requests raw camera access.

For development use Node 24 and npm. Run `npm ci`, `npm run build`, `npm test`, `npm run benchmark` and `npm start`. The development server listens on [this computer](http://127.0.0.1:4173/xrscanner/) only. You can choose a port with `node serve.mjs 4174`.

For capture, open the site over HTTPS in Android Chrome on a device with Google Play Services for AR, WebXR CPU depth and DOM overlays. A computer's loopback URL is local to that computer. If you already have an authorized USB debugging connection and Android platform tools, `adb reverse tcp:4173 tcp:4173` forwards the default preview port. Then visit `http://localhost:4173/xrscanner/` in Chrome on the connected phone. Remove that forwarding with `adb reverse --remove tcp:4173` when done. A plain HTTP LAN URL generally cannot start WebXR.

## First Galaxy S24+ check

1. Measure the width of a rigid box with a tape. Set it in front of a wall. Leave the floor out of view for the first pass. Add a chair and an open doorway to later trials.
2. Keep the 20 mm grid and 3 m maximum depth for the first run. Under **Test recording**, select **Model + depth, poses & photos**. Choose **Model + depth & poses** for a test without images. The default **Model only** keeps no replay recording.
3. Tap **Record**, grant any required browser permissions and move sideways slowly, about 1–2 m from the box. **Depth** is the browser's center reading. **Map** estimates that distance from existing geometry before the latest observation is added. Neither number is an independent physical reference.
4. Tap **Mark pass** after the first sweep. If you skip this, the app keeps an early snapshot automatically once it has at least eight accepted views and a mesh. Move around the box and back to the starting corner. Check whether the edge appears twice. Toggle the overlay to see the camera clearly.
5. Tap **Stop**. In the viewer, choose **Measure distance**, zoom in and tap two identifiable corners. Enter the taped width in centimeters. Check the same span in **First pass** and **Latest**, picking the corners again. The reference value never calibrates or changes the model. Repeat each pick to estimate user placement error.
6. **Points** shows the accumulated mesh vertices. **Raw** shows samples from the most recent integrated depth frame. **Support** colors the mesh by accumulated view count. A large count or small spread can coexist with a systematic error. Look for missing chair legs, closed gaps and false geometry as well as dimension errors.
7. Check **Frames** before leaving. Play or scrub the timestamped photos alongside the depth map. Tap the same feature in either image to look up its raw depth. Check that the top of the chair is at the same end of both images. Record actual dimensions, phone model and visible problems under **Scene notes**. Tap **Save ZIP** while the recording is still open. The GLB and stand-alone measurement report have separate download buttons.
8. On a laptop select **Open file** and choose the original ZIP or a legacy XRD1 `.xrscan`. Opening restores the recorded settings for a ZIP. After the first run, change the fusion method in settings and tap **Replay**. **Loop replay** repeats reconstruction with a fresh map on every pass. **Stop replay** freezes the current partial result. The frame viewer follows recorded time independently of reconstruction speed.

The report records signed length errors, endpoint coordinates, local depth disagreement, view counts, update latency, and pairs of center depths. The WebXR sampling check compares direct buffer reads with the browser's lookup at nine locations. That check can reveal indexing or unit errors. It cannot verify the sensor's physical accuracy.

## Recording a useful comparison

For the stool test, make one 20–40 second sweep across the top, both front legs and the gap under the seat. Move sideways, descend slowly and return to your first angle. Include some surrounding clutter. Keep the object still. A taped seat width and height make the capture much more useful for checking scale. No floor selection or manual calibration is required.

- Recording samples at most about 10 times a second when the browser supplies valid poses and depth. The ZIP retains the original WebXR depth bytes including unknowns and values outside the chosen mapping range. This is the data exposed to the app, which may already have been smoothed by the device.
- **Model + depth, poses & photos** requires [WebXR camera access](https://immersive-web.github.io/raw-camera-access/). The camera samples at up to four JPEGs per second, with a 512 px long edge and no audio. Only one photo can be in flight. Playback follows the paired images and their timestamps. Scrubbing can inspect every depth frame. Each photo and its paired depth use the same XR frame. Physical sensor latency and calibration may still differ.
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

The first command prints a JSON comparison of simple, previous weighted and multi-view fusion on identical inputs. The second filters to frames submitted to the phone worker and writes a new GLB. A submitted frame can be unfinished at Stop. The viewer processes all saved frames, including those skipped live while the worker was busy. The CLI flags large center-depth disagreements for inspection. A discrepancy could indicate an occlusion, motion, an incorrect pose or a depth error. Check the photos and tape references before drawing conclusions.

### Check a reconstruction against withheld views

The third command skips every seventh input during fusion and renders the final triangles from the skipped poses. The default skips frame IDs 6, 13, 20 and so on. Use `--holdout=2` to skip IDs 2, 9, 16 and so on. Evaluation begins after two in-range inputs. It compares the nearest visible mesh depth at each sampled ray to a valid in-range measurement. The test samples a grid of up to 96 pixels per side with the original projection and depth UV transform.

- `within10cmPct` includes missing geometry in the denominator. Check `coveragePct` alongside it.
- `nearerOver10cmPct` flags possible false foreground. `fartherOver10cmPct` flags surfaces that may have holes or be too far away. Both count percentages of all valid sampled rays.
- Absolute error percentiles cover rays that hit the mesh. No intersections give null errors. `worstFrames` ranks low agreement for inspection.
- Adjacent phone depth frames can share systematic errors and smoothing. This test measures internal consistency. Independent physical dimensions are still needed to check scale. Compare methods with the same offset and settings. Omit `--holdout` when exporting the complete model.

## How it works

- `src/frame.ts` copies depth within the XR frame, applies the browser's coordinate transform, and handles legacy recordings. `src/recording.ts` manages the ZIP, with photo capture in `src/camera.ts` and previews in `src/review.ts`.
- `src/fusion.ts` holds a sparse grid of 8 × 8 × 8 sample blocks. It integrates signed distances near surfaces and meshes changed cells with Marching Cubes. Several reliable observations through a candidate can clear it. Multi-view mode withholds suspicious far returns when at least two recent views show a nearer surface across the current line of sight. Two supporting views can restore them. The clearing threshold ranges from two to ten unobstructed contradictions depending on prior view support. It keeps four unmasked observations so real openings can reappear. A persistent sensor bias can still become geometry.
- `src/worker.ts` isolates reconstruction. The app skips incoming work while busy. Stop freezes the latest completed mesh. Saving a GLB only serializes that geometry.
- `src/viewer.ts`, `src/model.ts` and `src/app.ts` handle presentation, picking, file export, recording and replay.
- `tests/benchmark.mjs` compares two methods on identical, deterministic simulated depth frames. The camera poses are exact. The benchmark excludes phantom geometry from wall error and reports phantom vertices separately so a low error cannot hide them.
- `tests/stool.test.mjs` injects a three-frame depth error through a synthetic seat and checks both the empty region and retained surfaces. The scene is inspired by the phone video. Its dimensions and poses are simulated.

## Limits of this build

The initial targets are nearby static surfaces and short scans. The default map stops at 4,800 allocated blocks or around 400,000 triangles to preserve export headroom. Smaller grid spacing increases memory use. When the sensor starts with empty or out-of-range frames, mapping waits for three consecutive depth comparisons to agree. A depth mismatch with continuous poses withholds the frame. After three such mismatches, two renewed matches with the existing mesh allow scanning to resume. Pose jumps and tracking interruptions pause updates until multiple views agree with differently oriented surfaces. If tracking does not recover near a known corner, stop and export the partial scan. There is no global correction for gradual drift.

Device accuracy, performance under sustained load, and the provisional ±10 cm room benchmark still require phone tests. This build compares geometry methods. Learned depth refinement, texture mapping, editable selection boxes and large-area mapping remain later work.

ZIP support uses [zip.js under BSD-3-Clause](build/ZIP-LICENSE.txt). Three.js and its included add-ons are distributed under the [MIT license](build/THREE-LICENSE.txt).
