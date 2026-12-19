# XR Scanner accuracy experiments in priority order

[Accuracy plan](README.md)

**Start by finding where the scanner loses a surface.** Use the kettlebell and boot to test opposite errors. The scanner can miss material that exists or add material in empty space. A fix should preserve both the object and the air around it. The objects are test cases. The algorithms must work without their names, colors or part labels.

**Scope.** [Results so far](#results-so-far) lists what has been tried on the test recordings. Nothing has been timed on the phone yet. Run each reconstruction from one recording on the Galaxy S24+. Keep live capture responsive, target the current automatic finish time to about twice that time, and put heavier processing behind a separate Replay action. Desktop processing and combining recordings are deferred.

## Results so far

Measured 2026-12-19 and 2026-12-20 on the 13 recordings in `tests/export/` with `tools/replay.mjs --holdout --edges`, on a laptop.

| Experiment | Result |
| --- | --- |
| Score every candidate on the same photo regions (1) | Done. Older scores are not comparable. |
| Trace the kettlebell, boot, bottle and bench defects (1) | The 10 kg kettlebell’s grip was lost in the close-up step. The photo outline shape contained it, but as a solid arch, so it was rejected. The boot and cup openings were capped because outlines cannot show a recess. |
| Search farther depths per pixel (2) | Rejected. Other views confirmed 2 % of the pixels at most, and none in the grip’s gap. |
| Open a gap where several photos show the known background through it (2) | Kept. Opens the grip on both kettlebells and adds no opening to the other recordings. |
| Compare each outline shape with a hollowed version, pooled over all photos (2) | Kept. The boot and cup are open and hollow. Both kettlebells, the jar and the bottle stay solid. |
| Choose an outline shape by outline as well as texture (7) | Kept. Both kettlebells, the jar and the hairbrush beside the cup now use their photo outline shape. |

Summed over the recordings, photo edges improved by 2.7 mm and photo agreement rose slightly. The largest depth errors grew on the 10 kg kettlebell, whose recorded depth blends the grip into the floor. The object step takes 2.5 to 6 seconds longer on the laptop.

**Still open.** Wall thickness inside recesses (the cup’s wall comes out about 9 mm instead of 2 mm), containers lying on their side, lumpy joined objects on the benches, bottle outlines that drift in some views, and all phone timing.

## Recommended order

| Priority | Experiment | What determines the next step |
| --- | --- | --- |
| 1 | Fix comparisons and trace each defect | Find the first failing stage. If a good surface is lost later, protect it there first. |
| 2 | Test visibility and alternative depths | Can the same evidence recover missing material and reject false material? |
| 3 | Test surface shape and object boundaries | Separate noise, distorted geometry, thin faces and objects that touch. |
| 4 | Improve capture and view choice | Can better angles or sharper frames help at the same time and memory cost? Move this up when evidence is missing. |
| 5 | Test learned geometry and local mixing | Find whether any method adds accurate surfaces before training a selector. |
| 6 | Check selection, scale and larger scenes | Preserve relative placement and detail across subjects, tracking interruptions and exports. |
| 7 | Compare solid surfaces and verify the exported files | Choose the closest valid solid while preserving the most faithful scan. |

Run the opening, thickness and export checks from the first experiment. The last row is when to optimize closure itself. Start phone timing immediately. Move any expensive winner to extended Replay if it misses the automatic budget.

## 1. Establish a trustworthy comparison

**Use the existing tools first.** In `tools/replay-run.mjs`, compare the current `multi` method with the same section, resource limits and held-out frame IDs. Keep `--holdout` and `--edges` for quick checks. The benchmark in `tests/benchmark.mjs` measures a wall and a temporary foreground patch. Keep it as a regression test.

**Fix the comparison before ranking methods.** Since 2026-12-19 `tools/validation.mjs` chooses neighboring photos from the recorded depth, so every candidate is scored on the same photo regions and an empty view counts as missing. `--holdout` withholds every seventh target, but the consistency check can still draw neighbors from all photos. Freeze evaluation pairs, regions and expected visible areas independently of every candidate. Count missing geometry against coverage. Hold out blocks of angles before choosing reconstruction views. Reserve separate, unseen objects and scenes for the final test.

**Trace the same camera rays twice.** Record the input measurements, first fused surface, close-up before and after cleanup, foreground replacement, photo depth proposals, second fusion and its close-up, object replacements, simplification and reopened export. Record which stages actually ran. `--no-objects` leaves close-up processing active. `--no-mvs` also removes the photo points needed for object proposals. Compare individual stages with identical inputs before claiming which one helped.

**First deliverable.** For each failure, save a side-by-side render from the same camera, a cross-section and the first stage where a known feature changes. If a shape is present before cleanup, compare preserving it against the current cleanup before adding a new depth model.

### Test cases and controls

| One recording per run | Score separately | Negative control or failure to catch |
| --- | --- | --- |
| Kettlebell `2026-12-18T22-15-23` | Both attachments, grip continuity and width, visible passage, body cross-sections | Removing the grip can improve apparent background visibility. A solid arch can match the outer outline. |
| Boot `2026-12-18T20-01-51` | Rim, visible lining, depth to first supported interior surface and intact sole | Compare a measured recess, a through-hole and a painted patch on a flat surface. |
| Benches `2026-12-18T20-05-07` and `2026-12-16T22-28-27` | Flatness, plane height and tilt, gaps, low objects and erroneous joins | Erasing small objects can improve average flatness. Preserve ramps and real steps. |
| Measured thin, curved and branched shapes | Thickness, diameter, attachment count, curvature and missing length | Include a sheet, a round rod and a flat strap. A smoother but smaller object fails. |
| Tracking breaks `2026-12-16T10-36-18` and `2026-12-16T10-43-23` | Coverage by section, drift, doubled edges and false joins | Test each file on its own. The first lacks photos. Similar walls can create plausible false alignments. |

**Establish physical accuracy.** The current `tests/export/measurements.json` has no entries in `measurements`. Use known synthetic shapes and independently measured dimensions. Reserve real camera angles for checking visibility. Smoothed depth and predictions derived from the same photos share errors. Use [ETH3D’s distinction between accuracy and completeness](https://www.eth3d.net/high_res_multi_view?metric=accuracy) on observed areas. Report hidden-surface estimates separately.

**Check transfer.** Keep these known scans for diagnosis. Test the same shapes under changed texture, lighting and gloss, then similar appearances with different shapes. For external checks, [Skoltech3D](https://openaccess.thecvf.com/content/CVPR2023/papers/Voynov_Multi-Sensor_Large-Scale_Dataset_for_Multi-View_3D_Reconstruction_CVPR_2023_paper.pdf) provides difficult materials and structured-light reference geometry. [ScanNet++](https://openaccess.thecvf.com/content/ICCV2023/papers/Yeshwanth_ScanNet_A_High-Fidelity_Dataset_of_3D_Indoor_Scenes_ICCV_2023_paper.pdf) provides an indoor reference for larger scenes. Neither establishes S24+ performance.

## 2. First reconstruction experiment

**Why this comes first.** The kettlebell’s current reference set includes frames 69, 84 and 225. In all three, sampled depth inside the visible gap can be mistaken for foreground. The boot also retains useful views. `src/mvs.ts` searches only as far as 1.10 times the initial mesh depth and filters for nearer points. The correction in `mvs_splat` in `wasm/src/lib.rs` can bring a surface forward but cannot push a false lid back. Other stages can still affect either result.

**Run four variants with the same views and poses.** Compare the current result, visibility checks alone, extra depth proposals alone and both together. For diagnosis, record the proposed surface before applying it and after fusion. Compare reference views reserved for scoring only after all choices are frozen.

1. **Visibility.** Following [Merrell et al.](https://mordohai.github.io/public/Merrell_DepthMapFusion07.pdf), distinguish an occluded point from a line of sight that would have to pass through a proposed surface. Protect clear paths to verified matches. Treat missing returns as unknown.
2. **Depth proposals.** Keep nearer and farther possibilities where views disagree. Include a search from photo outlines where the first mesh is absent. Use [probabilistic silhouettes](https://www.cv-foundation.org/openaccess/content_cvpr_2013/html/Tabb_Shape_from_Silhouette_2013_CVPR_paper.html) to tolerate small camera and outline errors. Require independent support before moving a surface. A visible interior stops a ray. It does not imply a tunnel.

**Decision.** If plausible geometry is never proposed, investigate view choice or learned depth. If a valid candidate is rejected, inspect visibility and confidence. If it survives until cleanup or export, change only that stage first. Reject an improvement that recovers a grip by filling the gap or clears a recess by removing its back wall.

## 3. Test the cause of each shape error

| Start when the trace shows | Compare one change at a time | Keep only if |
| --- | --- | --- |
| A noisy patch on a true plane | Current snapping against a connected plane proposal competing with measured relief, inspired by [ACMP](https://arxiv.org/abs/1912.11744) | Median and 95th percentile distance to a reference plane fall without shifting it or flattening low features. |
| Ripples or a lumpy body | Estimate depth reliability across views first. Compare with [guided normal filtering](https://onlinelibrary.wiley.com/doi/10.1111/cgf.12742) only for small residual ripples. | Cross-sections, volume and edge location still agree with reference measurements. Check broad distortion separately. |
| Opposite faces merge during fusion | Current volume against a local [Directional TSDF](https://arxiv.org/abs/1908.05146) that keeps opposite surfaces apart | Both faces and their spacing survive, without extra shells or excessive memory. |
| Several objects become a single blob | Compare local support surfaces, then cross-view outline grouping, then both. Keep identical input masks for the grouping test. | Fewer false joins and splits, with small items and real contacts intact. |

**Avoid repeating failed trials.** Project notes in `CLAUDE.md` report regressions or mixed results from globally relaxing plane checks, finer grids, wider prompts and replacing phone depth wholesale. Revisit only when the trace identifies a specific missing condition. Keep a direct comparison with the previous version.

## 4. Collect and select better views

**First use existing files.** Compare current sampling with [visibility-aware view choice](https://arxiv.org/abs/2302.07182) at the same photo count and byte budget. Favor sharp, overlapping angles that clarify a disagreement and avoid repeatedly counting almost identical views. Then compare a larger pool in extended Replay. This isolates better selection from doing more work.

**Then test new captures if needed.** Compare a normal scan with one that gives a brief cue to move sideways or look into a poorly observed area. With equal scan time, compare recovered detail and time to useful coverage. The idea draws on [quality-driven view planning](https://graphics.uni-konstanz.de/publikationen/Wu2014QualitydrivenPoisson/Wu2014QualitydrivenPoisson.pdf). Separately compare higher-resolution keyframes with the same frames downsampled to the current 512-pixel long edge. Include capture stalls and storage cost. These are separate trials, with one recording as input each time.

## 5. Decide when learned methods earn their cost

**Start in optional Replay.** Test the smallest viable posed multi-view model on a short overlapping group of photos. [Depth Anything 3 Small](https://github.com/ByteDance-Seed/Depth-Anything-3) is a candidate. Verify scale, camera transforms, supported operators, loading and peak memory first. Compare the output alone, as a regional proposal, and with the original geometry as a fallback. Run heavy methods sequentially. Stop early if a model cannot fit on the phone alongside the scan.

**Measure the available improvement.** On calibration scenes with known geometry, compare the best single method, a simple confidence score, and the best local choices possible with the answer known. Measure seams and the exported surface too. This last comparison estimates potential and cannot be deployed. If it barely improves on one method, work on better inputs or shape proposals. If every candidate misses a feature, a selector alone cannot restore it.

**Learn what to trust, then what to run.** First test a small decision forest or neural network that ranks completed estimates by geometry error and missed detail. Compare numerical inputs with added image features. [MoE3D](https://arxiv.org/abs/2601.05208) motivates choosing between competing depths at boundaries. [LiteMVS](https://arxiv.org/abs/2608.03851) motivates teaching a smaller model from stronger geometry estimates. Treat these as design references. Their results do not establish phone compatibility.

**Only then try skipping work.** Compare running all viable methods with a small selector trained to predict each method’s added benefit from cheap inputs available beforehand. Count useful methods skipped, quality lost and actual time saved. Charge the cost of processing a whole image when needed. A language model for choosing Replay actions is a lower priority. Test it only against a numerical selector with the same actions, information and time. No named model is required.

## 6. Check subject selection and scene scale

**Selection.** Compare current grouping with [cross-view mask consensus](https://openaccess.thecvf.com/content/CVPR2024/papers/Yan_MaskClustering_View_Consensus_based_Mask_Graph_Clustering_for_Open-Vocabulary_3D_CVPR_2024_paper.pdf). Score automatic results before any help. Then test optional inclusion, exclusion, splitting and undo. Record time and taps, and verify that Replay preserves the corrected selection. Export a subject, the subject with its support, and the whole scene. Reopen all three and compare scale, position and contact.

**Scale.** Within one recording, compare the best single tracking section with verified alignment of overlapping sections. Measure error on revisiting a doorway, extra coverage, false joins and missing branches. Test the largest scene that fits, then one that forces data out of active memory. Inspect seams and the reopened file. A short room scan cannot establish whole-house accuracy.

## 7. Select and validate a solid result

**Run a controlled repair test.** Hide a portion of a measured model, including a side wall of a passage, part of a cavity or an underside. Compare local surface continuation, [volumetric diffusion constrained by known empty space](https://www.graphics.stanford.edu/papers/holefill-tr-2001-07/) and any feasible joint reconstruction or learned completion. Include the unrepaired surface to quantify damage. An effective single method can win.

**Judge accuracy first.** Test passage clearance, grip connections, cavity depth, wall thickness and displacement of measured surfaces before and after repair. For print export, require closed, consistently oriented surfaces with valid vertex neighborhoods, no self-intersections and the intended enclosed volumes after reopening. If all valid solids alter a feature, offer the least damaging one with the change identified and retain the faithful scan. A failed solid check must be reported.

## How to advance an experiment

**Proposed decision rule.** Compare each change with the current version and the best accepted version on identical inputs. Establish repeatability and reference error before choosing tolerances. Require improvement beyond that uncertainty on the target defect, no loss of verified features and no material regression on unseen cases. Report per-scene results and the worst failure. Keep the simpler method when results are indistinguishable.

| Stage | Measure on the same S24+ | Decision |
| --- | --- | --- |
| Live | 95th percentile update time, dropped frames, tracking losses, coverage per minute | Keep capture responsive over sustained runs. Move costly work out of capture. |
| Automatic | Stop to exportable result, cold and warm runs, memory and quality | Aim for current time. Accept up to roughly 2× for demonstrated improvements. Move slower options to Replay. |
| Extended Replay | Accuracy gained per pass, peak memory, storage, heat and interruption recovery | Allow long runs. Stop when added work no longer improves the result. Keep the best validated version recoverable. |

**Record each decision.** Save the version, recording, tracking section, view split, method settings, before and after measurements, worst local error, runtime and memory. Mark each change for live use, automatic finish, optional Replay, further investigation or rejection. Report what would change that decision.
