# XR Scanner

The static site in this directory reconstructs a triangle mesh from WebXR depth and camera poses while recording. A synthetic chair runs through the same worker on first load. The chair shows what the pipeline does with simulated measurements. It is not a recorded phone scan.

## Run the site

Serve `index.html`, `style.css` and the entire `build/` directory together. They work under a subpath such as `/xrscanner/`. The compiled files are included for static hosting. Rebuild them after changing TypeScript. The app does not fetch models, send scan data to a server, or request raw camera images.

For development use Node 24 and npm. Run `npm ci`, `npm run build`, `npm test`, `npm run benchmark` and `npm start`. The development server listens on [this computer](http://127.0.0.1:4173/xrscanner/) only. You can choose a port with `node serve.mjs 4174`.

For capture, open the site over HTTPS in Android Chrome on a device with Google Play Services for AR, WebXR CPU depth and DOM overlays. A computer's loopback URL is local to that computer. If you already have an authorized USB debugging connection and Android platform tools, `adb reverse tcp:4173 tcp:4173` forwards the default preview port. Then visit `http://localhost:4173/xrscanner/` in Chrome on the connected phone. Remove that forwarding with `adb reverse --remove tcp:4173` when done. A plain HTTP LAN URL generally cannot start WebXR.

## First Galaxy S24+ check

1. Measure the width of a rigid box with a tape. Set it in front of a wall. Leave the floor out of view for the first pass. Add a chair and an open doorway to later trials.
2. In capture settings, keep 20 mm grid spacing and a 3 m maximum depth. For a reproducible trial, enable **Keep depth frames for replay**. This optional buffer stops at 40 MiB or 500 frames. Recording geometry continues.
3. Tap **Record**, grant any required browser permissions and move sideways slowly, about 1–2 m from the box. **Depth** is the browser's center reading. **Map** estimates that distance from existing geometry before the latest observation is added. Neither number is an independent physical reference.
4. Tap **Mark pass** after the first sweep. If you skip this, the app keeps an early snapshot automatically once it has at least eight accepted views and a mesh. Move around the box and back to the starting corner. Check whether the edge appears twice. Toggle the overlay to see the camera clearly.
5. Tap **Stop**. In the viewer, choose **Measure distance**, zoom in and tap two identifiable corners. Enter the taped width in centimeters. Check the same span in **First pass** and **Latest**, picking the corners again. The reference value never calibrates or changes the model. Repeat each pick to estimate user placement error.
6. **Points** shows one depth frame. **Support** colors the mesh by accumulated view count. A large count or small spread can coexist with a systematic error. Look for missing chair legs, closed gaps and false geometry as well as dimension errors.
7. Save the JSON test report and the GLB for the selected pass. With frame retention enabled, save the `.xrscan` file from settings before replacing the scan or reloading. The GLB is geometry only. The recording contains depth, timestamps, poses and projection data that can reveal room layout. Share it only if appropriate.
8. For an A/B test, open the same recording with **Simple average** and **Weighted with clearing** at identical grid spacing and depth range. Compare the same physical spans, gaps, and false surfaces. If recording was capped, compare two replays of the same captured prefix. Avoid comparing a partial replay to a longer live session.

The report records signed length errors, endpoint coordinates, local depth disagreement, view counts, update latency, and pairs of center depths. The WebXR sampling check compares direct buffer reads with the browser's lookup at nine locations. That check can reveal indexing or unit errors. It cannot verify the sensor's physical accuracy.

## How it works

- `src/frame.ts` copies depth within the XR frame, applies the browser's coordinate transform, and reads or writes local recordings.
- `src/fusion.ts` holds a sparse grid of 8 × 8 × 8 sample blocks. It integrates signed distances near surfaces and meshes changed cells with Marching Cubes. Several reliable observations through a candidate can clear it. A nearer occluder leaves the area behind it unknown.
- `src/worker.ts` isolates reconstruction. The app skips incoming work while busy. Stop freezes the latest completed mesh. Saving a GLB only serializes that geometry.
- `src/viewer.ts`, `src/model.ts` and `src/app.ts` handle presentation, picking, file export, recording and replay.
- `tests/benchmark.mjs` compares two methods on identical, deterministic simulated depth frames. The camera poses are exact. The benchmark excludes phantom geometry from wall error and reports phantom vertices separately so a low error cannot hide them.

## Limits of this build

The initial targets are nearby static surfaces and short scans. The default map stops at 4,800 allocated blocks or around 400,000 triangles to preserve export headroom. Smaller grid spacing increases memory use. Tracking interruptions pause updates until multiple views agree with differently oriented surfaces. If tracking does not recover near a known corner, stop and export the partial scan. There is no global correction for gradual drift.

Device accuracy, performance under sustained load, and the provisional ±10 cm room benchmark still require phone tests. This build compares geometry methods. Learned depth refinement, texture capture, editable selection boxes and large-area mapping remain later work.

Three.js and its included add-ons are distributed under the [MIT license](build/THREE-LICENSE.txt).
