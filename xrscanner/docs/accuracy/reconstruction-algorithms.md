# XR Scanner reconstruction algorithms and scan evidence

[Accuracy plan](README.md) · [Experimental roadmap](experimental-roadmap.md)

**Preferred direction.** Combine the best local evidence from multiple methods into one coherent reconstruction. Use captured views to check the shape, including transitions between methods. Reserve heavier models and repeated comparisons for optional extended Replay.

**Current target.** Capture, reconstruction, extended Replay, watertight finishing and export must all work on the Galaxy S24+ itself. Evaluate the existing mobile Chrome path first. A model that needs a desktop or a remote inference service is outside the current plan.

These are research recommendations for a future implementation session. The observations come from saved recordings, the current source, and earlier experiments documented in `CLAUDE.md`. No candidate has been benchmarked here. File paths below are relative to `xrscanner/`.

## A general approach for different objects and materials

A bright lining, a dark lining and a patterned one can have exactly the same shape. A printed circle on a solid surface can look like an opening. The method should respond to changes in viewpoint, visible edges and geometry. Color and brightness can help identify a patch within a scan, but neither establishes its shape.

| Stage | Evidence to use | Where to spend more time |
| --- | --- | --- |
| Live capture | Keep responsive depth fusion. Preserve photos with new angles and useful details, including parts the first mesh missed. | Record which areas have conflicting depth, boundaries or poor coverage. |
| Automatic finish | Use the current geometry, local planes, existing masks and photo matches. Compare a small set of alternatives where they disagree. | Aim for current time to roughly twice as long. Keep the quick result when uncertain. |
| Optional extended Replay | Revisit all recorded views in overlapping groups. Add learned depth, surface directions and mask estimates. | Spend time on regions where the possible shapes differ. Verify the whole scene again before accepting the changes. |

**Find difficult areas without naming the object.** Look for inconsistent depth order, moving contours that the mesh cannot explain, surfaces that disagree across angles, and poor matches near strong edges. Search the photos outside the current mesh outline too. Otherwise a completely absent handle may never be considered.

**Compare distinct shapes before averaging.** Keep foreground, background and unknown separate. If some observations place a point on a grip and others put it on the far wall, averaging them creates a surface in midair. Combine compatible measurements within each proposed surface. Score competing surfaces by whether they explain visible edges, depths, occlusion and clear lines of sight in other views.

**Learn which source to trust.** Estimate local reliability from agreement across camera directions, blur, visibility, uncertainty in camera alignment, match strength, estimated sensor noise and disagreement among methods. Normalize distances using measured uncertainty and scale. Never count multiple predictions from the same photos as independent votes. Retain the original geometry as a candidate and let the method abstain.

### How a model could choose methods for unfamiliar shapes

**First choice to test.** Train a small model to predict how much each available method would improve a region of the final mesh. Give it measurements from overlapping views and the time available. Give it the option to keep the current surface. No rule assigns a method to a named part, color, material or class. The same region can merit different treatment after another view arrives.

**Two distinct decisions matter.** Before running a method, predict the benefit of spending time on it. After it runs, judge its actual output against the other evidence. The first decision saves work. The second can improve accuracy even when every method runs. Compare them separately so skipping a useful method cannot be mistaken for a fusion error.

| Research | What it demonstrates | What to try here |
| --- | --- | --- |
| [MoE3D](https://arxiv.org/html/2601.05208v3) | A network learns to favor one of several depth estimates at each pixel. This sharpens boundaries where averaging can create points between surfaces. | Keep several plausible depths at a boundary. Test whether a learned choice preserves narrow gaps and thin surfaces through final meshing. |
| [LiteMVS](https://arxiv.org/html/2608.03851v1) | Several small networks weigh evidence for possible depths across views. A larger model teaches the smaller system during training. | Compare learned image features plus geometry with geometry alone on smooth, shiny and repetitive surfaces. Test whether a small model can retain the benefit after training. |
| [MoRE](https://arxiv.org/abs/2510.27234) | A learned router sends each input feature to a subset of experts inside a 3D vision network. | Test whether selecting only the most useful methods saves time without losing a surface. Whole reconstruction algorithms have different costs from layers in a network. |
| [Learned Semantic Multi-Sensor Depth Map Fusion](https://openaccess.thecvf.com/content_ICCVW_2019/papers/3DRW/Rozumnyi_Learned_Semantic_Multi-Sensor_Depth_Map_Fusion_ICCVW_2019_paper.pdf) | A model can learn confidence for depth from several stereo algorithms as well as different sensors. | Start with existing independent estimates. Learn how much to trust each from its inputs and errors. |

**What to learn from.** In training, run all feasible combinations on reference scenes, or sample combinations if there are too many. Measure what changes when adding one method to the methods already used. Reward recovery of missing surfaces and correct dimensions. Penalize false material in observed air, lost details and seams. Count the cost of loading a model and processing all its required views. Keep examples where every proposed change made the mesh worse.

**How to avoid learning the wrong shortcut.** Train the early decision using only information available before the extra work. Include camera separation, blur, depth spread, visible coverage, outline mismatch and optionally learned image features. Sample regions in the images as well as on the mesh. Use measured or synthetic reference shapes for geometry. A view used to choose a candidate cannot also serve as its independent test. A hidden surface without a reference stays unscored.

**How to test selective computation.** Compare all methods with learned fusion against a selector that runs one, several or no extra methods. Log how often it skips a method that would have helped, which methods it always selects, and the resulting geometry error. Evaluate on new objects, devices and rooms. Check repeated views of one region for flickering choices. Prefer the smaller approach if it preserves the same detail on these tests.

### How to combine regions without seams

| What the methods predict | Proposed treatment | Check against the scan |
| --- | --- | --- |
| Slightly different locations for the same surface | Combine compatible observations using their estimated reliability. | The surface stays at the correct height, angle and width. |
| A nearer and a farther surface along one ray | Keep both possibilities until views from other angles resolve visibility. | No artificial layer appears halfway between the two. |
| A protrusion visible only in photos | Test its outline and attachments in multiple views, including where the original mesh has no surface. | A grip stays attached at both ends. Its gap remains open. |
| Two distinct objects in contact | Use their contact as a boundary. Retain the identity of each object. | Each object can be selected independently. |
| A region hidden from every view | Compare plausible closures and keep estimates distinct from observations. | The inferred surface avoids known empty space and leaves measured surfaces intact. |

**Combine evidence before building final triangles where practical.** [Curless and Levoy](https://graphics.stanford.edu/papers/volrange/) describe integrating aligned measurements in a shared volume. The current scanner already does this for depth. The proposed change is to retain distinct alternatives until local evidence can separate them, then extract a consistent surface across the overlap. If only finished meshes are available, [mesh zippering](https://graphics.stanford.edu/papers/zipper/gamma-corrected/) is a reference for joining overlapping patches. Avoid splicing unrelated triangle edges.

**Choose regions together.** Prefer neighboring estimates that meet smoothly where the scan supports one surface. Allow sharp transitions at a verified crease, rim or object boundary. Check for doubles, gaps and unintended bridges after combining the regions. Independent winners for individual pixels can create rough surfaces even when each method looks reasonable in isolation.

**Keep sources independent where possible.** A model that consumes phone depth can repeat its bias. Two networks using the same view can agree on a wrong edge. Evaluate candidate combinations on views withheld from those estimates. Reserve a separate set of angles and complete scenes for final evaluation so the selection process cannot tune itself to its own test.

**A way to combine shape and closure.** [Poisson reconstruction with envelope constraints](https://www.cs.jhu.edu/~misha/MyPapers/SGP20.pdf) bounds the allowed reconstruction with an enclosing mesh. Consider this when a reliable envelope already exists. An envelope that blocks a handle opening offers no guarantee the reconstruction will recover the gap. Verify local clearances and measured dimensions independently.

### Which learned models to compare

**First candidate for extended Replay.** [Depth Anything 3 Small](https://github.com/ByteDance-Seed/Depth-Anything-3) uses multiple photos and can take camera poses. Its [published weights](https://huggingface.co/depth-anything/DA3-SMALL/tree/main) are 137 MB. Use the [pose alignment option](https://github.com/ByteDance-Seed/Depth-Anything-3/blob/main/docs/API.md) to work in the scan’s scale. Check scale independently against trusted distances. The small model does not provide an independent metric reference.

**Deferred desktop comparison.** [MapAnything](https://github.com/facebookresearch/map-anything) accepts photos, camera calibration, poses and depth. Its [Apache checkpoint](https://huggingface.co/facebook/map-anything-apache/tree/main) is 4.91 GB. [ONNX Runtime Web](https://onnxruntime.ai/docs/tutorials/web/large-models.html) documents a 4 GB limit for a model in its current WebAssembly path. The original checkpoint and a converted model can differ in size. Leave this comparison for later unless a smaller variant proves accurate and fits alongside the scanner on the phone.

**Learned fusion is a separate experiment.** [SenFuNet](https://arxiv.org/abs/2204.03353) learns how to combine sources with different errors. Its original sensors differ from this scanner. A small model could rank local candidates by expected error and the risk of losing real geometry. Train it only after confirming that the candidate set contains better shapes. If every candidate misses the handle, a better ranking model cannot restore it.

[RoutedFusion](https://arxiv.org/abs/2001.04388) separates interpreting noisy depth from updating the 3D surface. Compare that approach with a later decision among independent surface estimates. Treat method selection and model training as experiments. The research does not establish a winning network for these phone scans.

**Check the benefit before training.** On scenes with measured reference geometry, compare the current output, each source alone, a simple reliability score and the best local choice that would be possible if the reference were known. That last result estimates the room for improvement. If there is little room, improve the shape proposals. If there is a large gap, investigate learned selection. Never use the reference to choose a result in the final test.

**Decision test.** On exactly the same inputs, compare the current output, each method alone, the strongest single method selected per scene, simple averaging, and regional fusion. Report errors on observed geometry, completion of hidden surfaces, object boundaries and transitions separately. Remove each source in turn to see which one actually adds useful information. Prefer the less complex approach when accuracy is indistinguishable.

**Why this differs from previous trials.** The project notes report mixed or negative results from replacing depth frames with learned depth and from weighting frames against the first mesh. A model trained to agree with a faulty first mesh may reinforce its errors. Compare alternative local surfaces after fusion and after object replacement. Judge the exported shape with unused views and independent measurements.

**Deployment checks.** Keep the original poses and camera calibration as the reference. Verify axis conventions, camera-to-world versus world-to-camera transforms, image crops, depth units and scale on a known scene. Checkpoint size excludes the memory needed during inference. [ONNX Runtime Web](https://onnxruntime.ai/docs/tutorials/web/) supports a subset of operators on WebGPU. A [community DA3 exporter](https://github.com/MSch8791/da3_onnx) defaults to images in and depth out. Check that pose inputs and confidence outputs survive conversion before considering browser use. Model choice and download size remain open. All inference on the user’s scan runs locally.

### Which selector to test on the Galaxy S24+

**Recommendation.** Compare the options below on the same scan inputs. Start with the simplest model that can learn from the measurements. Keep the model choice open. The papers establish useful approaches. None establishes a winner for this scanner in mobile Chrome.

| Candidate | How to use it | Reason to keep it |
| --- | --- | --- |
| Simple reliability score | Compare the current result with agreement across views and estimated measurement noise. | Provides a cheap baseline for every stage. |
| Small decision forest or neural network | Predict expected improvement and uncertainty from numerical inputs for many regions at once. [Learned stereo confidence](https://openaccess.thecvf.com/content_cvpr_2015/papers/Park_Leveraging_Stereo_Matching_2015_CVPR_paper.pdf) gives a precedent for the forest. | First candidate for automatic finishing. Consider live use only after measuring its impact on capture. |
| Compact vision model | Reuse image features already computed for the relevant views where possible. Compare with a small [MobileNetV4](https://arxiv.org/abs/2404.10518) encoder trained with the same geometry targets. | Keep if features recover detail that numerical summaries miss on unseen scenes. |
| Larger reconstruction model or ensemble | In optional Replay, compare all viable sources and refine the shape using more views. Use reliable, independently checked improvements to teach a smaller model for future scans. | Measures how much the faster choices leave behind and can improve the final export directly. |
| Small language model | In optional Replay, give a short summary of progress and unresolved conflicts. Ask it to choose the next action from a fixed list. Compare with a numerical model given the same choices and budget. | Worth keeping only if it improves the final shape or reaches equal quality sooner. |

**Example Replay decision.** A new set of views may reveal an edge outside the current mesh. The planner can request more views from the recording, a different depth estimate, a local refinement or a stop. The geometry checks decide whether to keep the change. If a method depends on the whole image, charge for the whole image once and share its output across regions. Selecting a few pixels after inference saves no model work.

**Language model feasibility.** [FunctionGemma 270M](https://huggingface.co/google/functiongemma-270m-it) is one text-only option designed for custom function calling after tuning. It would need structured measurements supplied by the scanner. Google’s [phone demonstration](https://developers.googleblog.com/en/on-device-function-calling-in-google-ai-edge-gallery/) uses a native app on a Pixel 7 Pro. The [community ONNX conversion](https://huggingface.co/onnx-community/functiongemma-270m-it-ONNX/tree/main/onnx) lists 426 MB for the Q4F16 data file alone. Download size, working memory and speed in this app are separate questions.

**Browser constraints.** [Chrome’s Prompt API](https://developer.chrome.com/docs/ai/prompt-api) currently excludes Android from foundation model support. [LiteRT-LM for the web](https://developers.google.com/edge/litert-lm/js) lists specific web models in preview. Check the exact file and runtime before testing a model. The scanner already loads EdgeSAM through ONNX Runtime Web in `src/objects.ts`. That makes a small compatible network a practical first experiment.

**Device test.** [Samsung](https://www.samsung.com/fi/support/mobile-devices/comparison-between-the-galaxy-s24-ultra-s24-plus-and-s24/) lists 12 GB of RAM and two possible chipsets for the S24+. Record the actual chip, browser and graphics capabilities. Run cold, warm and sustained trials with the rest of the scanner active. Include model downloads, loading, memory peaks, frame delays, heating, failed loads and time to export. Test unloading one large model before starting the next. If an optional model fails, retain the best validated result so far.

### How to run an extended Replay on the phone

**Trade time for memory.** Keep a coarse map of the whole scan for alignment. Decode overlapping groups of views around each region, run one heavy model at a time and retain compact depth alternatives, uncertainty and visibility. Release temporary data before loading the next model. Recheck the joins and real openings against the original views before accepting any change. Measure the final mesh, solid repair and export memory peaks too.

**Plan for interruption.** [Chrome can freeze or discard a hidden tab](https://developer.chrome.com/docs/web-platform/page-lifecycle-api). Test saving completed work between groups while the tab is active. [Browser storage private to the site](https://developer.mozilla.org/en-US/docs/Web/API/File_System_API/Origin_private_file_system) is one option for temporary data, subject to quota and clearing. Keep the original recording safe. Match saved progress to the recording, settings and model versions before resuming. Set a retention policy before keeping data across sessions.

**Proposed acceptance test.** On the S24+, compare an uninterrupted run with one interrupted by switching apps or locking the screen. Include a large scene, a low-storage case and a model that fails to load. Verify that progress can resume where saved, that the quick result remains recoverable and that a smaller batch preserves scale, thin surfaces and clear gaps. A pass that cannot fit should be skipped with a clear explanation. Never send the scan elsewhere as a fallback.

## What the new kettlebell scan shows

`tests/export/xrscan-2026-12-18T22-15-23.zip` contains 263 frames and 87 photos over 28.4 seconds. It records smoothed 160 × 90 depth and 236 × 512 photos. Live diagnostics report a 20 mm scene grid, a separate 9.03 mm subject grid, 64 photos, and an initial subject estimate. `src/app.ts` saves live diagnostics before any automatic replay, so these numbers cannot identify the final stage that lost the grip.

**Depth disagrees with visible foreground and background.** The table shows median camera depth in millimetres from a small region on the grip, in the gap and on the body. Compare values within a row. The three spots lie on different camera rays. A reversal is a warning that their order needs checking in 3D.

| Frame | Grip | Gap | Body | What the depth suggests |
| --- | ---: | ---: | ---: | --- |
| 69 | 720 | 618 | 358 | The grip appears farther away than the floor. |
| 84 | 566 | 481 | 492 | The depth barely separates the gap from the body. |
| 225 | 364 | 618 | 316 | The grip and body both appear in front of the floor. |

**How to verify.** Each sample is the median of a 13 × 13 photo patch mapped to the original depth grid using that frame’s `uv` transform and `scale`. Photo coordinates start at the upper left. Frame 69 uses x = 119 and y = 70, 130, 200. Frame 84 uses x = 130 and y = 172, 201, 253. Frame 225 uses x = 165 and y = 183, 240, 330. The patch size is a diagnostic choice. Many photo pixels share a depth sample. These readings are neither independent measurements nor ground truth.

**Which frames survive selection?** I checked the current unscaled first Replay pass with the entire recording. It selects 64 of 87 photos and includes 69, 84 and 225 in the 60 stereo references. The initial close-up tests for camera height and visible floor area admit 56 of 64, including those three. Frame 225 has live status `move` but retains its photo. These counts describe the inputs before later filtering.

**Why the gap is difficult.** Using the current photo-adjusted support plane and recorded poses, the same three gap samples appear about 56, 165 and 97 mm above the estimated floor. All exceed the current 32 mm cutoff for marking a raised sample on this plane. The phone can therefore supply foreground evidence in the visible gap. Color and later checks can still change that decision. These figures describe this recording only.

**Different cues survive in different places.** In frame 225, 21 of 169 sampled windows in the middle of the grip meet the stereo texture requirement, compared with 169 of 169 near its lower boundary at (165, 210). A method that follows both edges can help when the interior has little contrast. The coordinates are for verification only.

`src/openings.ts` ignores background regions that reach the frame boundary and requires three separated views to confirm a new loop. `src/appearance.ts` applies this test when comparing close-up shapes. `src/detail.ts` smooths the estimated volume twice and keeps the largest component. A broken connection can discard the rest of a grip. These are places to check, not established causes.

## Algorithms worth comparing

### 1. Recover both the handle and the open space

**Use confidence in the outline.** [Tabb’s silhouette probability maps](https://www.cv-foundation.org/openaccess/content_cvpr_2013/html/Tabb_Shape_from_Silhouette_2013_CVPR_paper.html) address thin objects under segmentation and calibration errors. The close-up path already uses color and view sectors. The separate object path in `src/objects.ts` turns each interpolated mask score into a yes or no vote. Test whether a calibrated soft vote preserves edges that some masks miss. Estimate reliability from agreement across distinct views and local edge quality.

**Score the grip and gap separately.** A model with no grip can show the floor in the right place. A filled arch can have the correct outer contour. Check both attachments, continuity and projected thickness of the grip, plus visible background beneath it. Apply these checks before accepting any replacement, including the whole-scene comparison in `src/objects.ts`. A cropped arc supports the segment in view. It cannot certify a complete loop by itself.

**If the grip never forms**, compare [Li et al.’s reconstruction with spatial curves](https://openaccess.thecvf.com/content_cvpr_2018/papers/Li_Reconstructing_Thin_Structures_CVPR_2018_paper.pdf). Fit a candidate path through multiple views of a slender part and estimate its width from paired outlines. The two sides of a curved silhouette move with viewpoint. Validate by projecting the resulting shape into unused photos. Reject a connection if the evidence supports only a short stub. Avoid assuming that the part is circular or symmetric.

[CurveFusion](https://arxiv.org/abs/2107.05284) combines short sequences along an estimated centerline. Consider this for elongated structures supported by several views. A curved outline alone does not establish a tube. A flat strap or a cable against a wall should also be in the comparison.

### 2. Choose views for each part of the scene

**Choose the views that resolve a disagreement.** `src/reference.ts` takes up to 64 photos under 32 MiB. `src/mvs.ts` sweeps up to 60 and takes nearby frames once the camera moves far enough. A suitable distance alone says little about whether both cameras see the same surface.

[Schönberger et al.](https://www.microsoft.com/en-us/research/uploads/prod/2019/09/P-2A-41.pdf) use visibility, viewing angle, resolution and triangulation geometry. Test a cheap version per region. Retain sharp photos with overlapping coverage and enough change in angle to determine depth. Keep some broad views for scale and coverage. Cap the influence of nearly identical viewpoints. A region outside the photo or behind another object supplies no negative vote.

**Make the most of one recording.** Keep the automatic pass within its current photo budget at first. Extended Replay could index every photo in the recording and decode overlapping groups as needed. Include views that show detail outside the initial mesh. Use views across a tracking interruption only when their alignment can be verified.

### 3. Recover a shoe recess without punching a hole through it

A handle can expose background. A recess ends on another surface of the same object. [Sinha and Pollefeys](https://www.microsoft.com/en-us/research/wp-content/uploads/2016/07/SinhaICCV05subm.pdf) explain the limits of outlines. The boot recording has useful views inside the cuff. Several selected photos contain both patches with usable texture and adjacent patches where the current stereo check rejects every sampled window.

`src/mvs.ts` searches to 1.10 times the estimated mesh depth. `mvs_splat` in `wasm/src/lib.rs` only replaces a valid phone measurement with a nearer one. This can restore a protrusion but cannot push a false lid deeper. The scanner already checks visibility and free space elsewhere.

**Compare near and far explanations locally.** [Merrell et al.](https://mordohai.github.io/public/Merrell_DepthMapFusion07.pdf) distinguish occlusion from a ray that passes through a claimed surface. [Hernández et al.](https://carlos-hernandez.org/papers/hernandez_cvpr07.pdf) model visibility in concavities. Test a wider local search behind suspect surfaces. Require several distinct views to place a deeper surface consistently and show a clear path to it. Preserve the rim, stop at the supported interior and protect the result during later outline replacement. Darkness, missing depth or a single long ray cannot establish a cavity.

The following study shows how to use visible patches to constrain nearby surfaces regardless of material or color. It separates evidence from saved views, learned estimates, and measurements that require a fresh capture.

- [Recovering shape in dark or textureless areas](textureless-surfaces.md)

### 4. Flatten surfaces without erasing low objects

**During capture**, [Feng et al.](https://merl.com/publications/TR2014-066) group neighboring depth patches that fit the same plane. Reuse the scanner’s plane estimates and measured noise to test connected patches where the current normal check is unstable. Stop expansion at supported height changes and boundaries. A slanted board can be flat too.

**During finishing**, [ACMP](https://arxiv.org/abs/1912.11744) and [TAPA-MVS](https://arxiv.org/abs/1903.10929) suggest comparing the fitted plane with observed depth and competing raised surfaces. Pool evidence across a patch. Let the plane carry more weight on blank areas and let consistent photo evidence protect a thin object on the table. Preserve the current result if the alternatives remain ambiguous.

`src/surfaces.ts` and `src/fusion.ts` already fit planes and refine horizontal heights using photos. Earlier tests in `CLAUDE.md` found that 43% of in-band table samples failed the normal check, yet simply relaxing it caused regressions. Disabling snapping hurt all photo scenes. Snapping the finished table mesh also made it worse.

### 5. Separate objects on a cluttered table

`src/fusion.ts` uses the first horizontal support for object proposals. `src/objects.ts` groups neighboring cells in a top-down grid. Two items that overlap from above can appear separate from the side. `src/detail.ts` can also modify neighboring geometry when replacing a foreground region.

**What the bench recordings show.** The initial unscaled Replay estimate for `20-05-07` finds two horizontal levels, about 123 mm apart after photo adjustment. The same check finds one strong horizontal level in `22-28-27`. Neither finding proves that a particular level is a shelf. Test which local contact surface best explains each object, and permit an unknown support. Use the separation only as a diagnostic.

**Use local supports and boundaries.** Compare nearby table or shelf surfaces for each cluster. [Stein et al.](https://openaccess.thecvf.com/content_cvpr_2014/papers/Stein_Object_Partitioning_using_2014_CVPR_paper.pdf) use local convexity to group surfaces. Treat inward creases as possible boundaries and require a second cue such as a recurring depth step or a visible gap. A handle joint can also have an inward crease. Keep the neighboring objects intact when evaluating a replacement.

**Improve matching at boundaries.** A fixed 7 × 7 photo window can include foreground and background. Test smaller or one-sided windows near edges and larger support only within a consistent region. [Adaptive Patch Deformation](https://openaccess.thecvf.com/content/CVPR2023/papers/Wang_Adaptive_Patch_Deformation_for_Textureless-Resilient_Multi-View_Stereo_CVPR_2023_paper.pdf) and [multiscale stereo with detail restoration](https://openaccess.thecvf.com/content_CVPR_2019/papers/Xu_Multi-Scale_Geometric_Consistency_Guided_Multi-View_Stereo_CVPR_2019_paper.pdf) are useful extended Replay references. Coarse estimates should be challenged again at full photo resolution.

### 6. Reduce lumps on curved bodies and preserve thin walls

**For ripples on an otherwise correct shape**, [guided mesh normal filtering](https://onlinelibrary.wiley.com/doi/10.1111/cgf.12742) smooths surface directions using nearby consistent faces. Test small adjustments to actual vertex positions within measured uncertainty. Protect rims, contact points, creases, the badge and handle joints. Check width at multiple heights and projected outlines so the body cannot pass by shrinking.

**For broad distortion**, first compare contours from independent views. A highlight that moves across glossy plastic is a poor landmark. [Ref-NeuS](https://openaccess.thecvf.com/content/ICCV2023/papers/Ge_Ref-NeuS_Ambiguity-Reduced_Neural_Implicit_Surface_Learning_for_Multi-View_Reconstruction_with_ICCV_2023_paper.pdf) is a heavier reference for reflection uncertainty. A cheaper experiment is to downweight inconsistent highlights in matching while retaining stable contours. A full neural reconstruction has unproven cost and benefit for these recordings.

**For opposite faces merging**, [Directional TSDF](https://www.ais.uni-bonn.de/papers/IROS_2019_Splietker.pdf) stores surfaces facing different directions separately. Consider this only where two faces are present before fusion and disappear as the scanner combines measurements. It needs extra storage and changes to mesh extraction. It cannot recover an unobserved side or a missing mask.

**If the same face changes with view angle**, [Voxfield](https://lucabartolomei.github.io/publications/IROS_2022_Voxfield.pdf) combines surface directions over time. Compare against the earlier single-frame correction that failed here. Restrict the comparison to a consistent surface and measure both roughness and changes in diameter.

**If intermittent depth outliers cause lumps**, [PSDF Fusion](https://dongwei.info/assets/pdf/psdf.pdf) estimates distance uncertainty and how likely an observation is to belong to the surface. Check forward and reverse order to expose early mistakes that become locked in. A single surface estimate cannot resolve two opposite faces.

## Closing a mesh while preserving real openings

**Decision.** Prioritize real-world shape for subjects, groups and the full scene. Aim for a single accurate, watertight result. If no solution meets both goals, the last resort for printing is the closest valid solid. The method may combine these goals or compare alternatives. No fixed sequence or retry loop is required.

**What a solid means here.** A closed surface separates object material from air. One continuous surface can travel around the outside of a boot, over its cuff, down the lining and across its footbed. A closed mesh can also have a tunnel through it, as under a handle. A cap across either opening could pass a watertightness test and still be wrong.

| What the recording shows | What must be preserved | Possible last resort |
| --- | --- | --- |
| A loop with a clear view of background | Both attachments, grip thickness and a continuous passage | Continue a missing section from both ends if the visible outlines support that path. |
| A recess with a hidden bottom | The rim, visible wall and all sightlines to confirmed deeper points | Join the unseen inner surfaces behind the deepest supported section, within the outer shape. |
| A base touching a table | The contact outline and any visible gaps below the object | Use the local support plane only where contact is supported. Preserve visible feet and undercuts. |
| Two adjacent objects | Distinct boundaries, gaps and contacts | Complete their hidden faces separately where justified. Avoid a bridge caused by overlapping viewing angles. |

### What the scanner checks today

`src/detail.ts` closes the contact surface at the detected support plane and preserves reachable tunnels. For simplified candidates it checks that triangles form a single ring at each vertex and that the Euler characteristic stays the same. These are useful safeguards. A solid lump and a lump with a deep recess can share the same Euler characteristic.

`src/model.ts` merges vertices with identical positions and writes a double-sided GLB. Subject and surroundings can be separate meshes. `tests/export.test.mjs` verifies coordinates, triangle counts and subject selection. These checks do not establish that each final mesh encloses a valid volume. Include the unsimplified fallback and the reloaded file in the evaluation.

### Methods that can preserve openings during closure

**Use visibility throughout reconstruction.** Keep verified air, observed material and unknown space distinct. A method can penalize surfaces that cross reliable sightlines while estimating the shape. [Shan et al.](https://openaccess.thecvf.com/content_cvpr_2014/papers/Shan_Occluding_Contours_for_2014_CVPR_paper.pdf) incorporate free space into surface reconstruction. [Vis2Mesh](https://openaccess.thecvf.com/content/ICCV2021/papers/Song_Vis2Mesh_Efficient_Mesh_Reconstruction_From_Unstructured_Point_Clouds_of_Large_ICCV_2021_paper.pdf) is a reference for deciding which parts of a volume are inside or outside from visibility. Prefer the actual recorded views where available. Neither method removes the need to check the output.

**Small missing patches.** Compare a local continuation of the neighboring surface with [volumetric diffusion constrained by known empty space](https://graphics.stanford.edu/papers/holefill-3dpvt02/). Check both sides of any thin part. Reject a repair that crosses a verified gap, shrinks a grip or changes a measured edge.

**A boundary is not always a hole to plug.** If the missing piece is the side wall of a passage, connect the corresponding rims along the wall. Putting a disk across each end destroys the passage. [Davis et al.](https://graphics.stanford.edu/papers/holefill-3dpvt02/) discuss complex gaps. [Alpha wrapping](https://doc.cgal.org/latest/Alpha_wrap_3/) can seal narrow passages or suppress fine details at the chosen scale, so watertightness alone cannot justify a global wrap.

**Larger unobserved regions.** In extended Replay, compare a geometric closure with a learned shape proposal. [Zakeri et al., WACV 2026](https://openaccess.thecvf.com/content/WACV2026/papers/Zakeri_Latent_Uncertainty-Aware_Multi-View_SDF_Scan_Completion_WACV_2026_paper.pdf) use uncertainty to guide completion from several partial views. Their seam smoothing sometimes removes thin surfaces. Test the proposal on unknown regions only, preserve fine measured geometry and verify the seams separately. Browser feasibility remains untested.

**How to rank results.** For the faithful scan, preserve verified openings, attachments, separations and measured dimensions. Prefer watertight geometry when differences are within measurement uncertainty. A filled opening fails the accuracy check even if the mesh encloses a valid volume.

**When a closed file is essential.** Among results that actually bound valid volumes, favor those that retain every supported opening and attachment. Compare damage to individual features, then displacement of observed surfaces and changes to inferred regions. A locally adjusted wall that preserves an opening is preferable to a smooth cap that destroys it. Avoid adding bridges between separate objects to force a connected model.

**If every solid compromises a feature**, use the least damaging valid solid for that export and disclose the change. Keep the faithful geometry available separately. If no result passes the solid checks, report the failure accurately. A visually closed surface alone is insufficient.

### How to verify a solid result

**Topology and dimensions.** After reloading the export, check that each edge has two oppositely directed faces and each vertex has one continuous fan. Check for zero-area triangles, duplicate faces, self-intersections, consistent orientation, valid enclosed volume and intended connected components. Compare scale, widths, clearance and cavity cross-sections with measured references. A double-sided preview cannot establish these properties.

**Verify the location and size of each opening.** Use [ray intersections](https://doc.cgal.org/6.1.1/AABB_tree/index.html) from reserved camera angles. A bundle of rays through a grip should still reach the background, and nearby rays should hit the grip. A boot should admit rays into the cuff and stop them on the lining where observed. For a doorway, check that the room remains connected through a passage of the measured width. A pinhole or an unrelated new opening must not pass.

**Detect local distortion.** Measure two-way [surface distances](https://doc.cgal.org/latest/Polygon_mesh_processing/) on corresponding observed regions. Compare typical, high-percentile and worst local displacement with repeat-view uncertainty, measured widths and known reference geometry. Exclude predicted backs from the measured-surface score and evaluate them separately. A tiny handle in a large room contributes little to the scene average, so check every critical feature independently.

The [3MF core specification](https://3mf.io/wp-content/uploads/sites/55/2025/02/3MF_Core_Specification_v1.3.0.pdf#page=17) describes manifold edges and orientation for solids. [CGAL’s repair manual](https://doc.cgal.org/latest/PMP_Mesh_repair/index.html) explains why filling a boundary can create self-intersections. These are validation references. GLB remains the existing format. Printer-specific wall thickness, tolerances and supports depend on the printing process. Preserve the actual dimensions in the scan.

**Test whether the guesses are accurate.** Start with a known complete model. Hide the underside, part of a handle or the base of a cavity from all input views. Compare geometric repair, learned repair and the combined method against the concealed reference. Report error on the hidden part separately from displacement of measured surfaces. Check for false caps, fused objects and missing tunnels even when average error improves. Repeat with entirely different objects and materials.

## How to tell whether a method helps

**Trace the first failure.** Compare the input, depth fusion, close-up volume before and after cleanup, photo correction, object replacement and exported mesh. For the kettlebell, identify where the grip first disappears or the gap first closes. The two defects can occur at different stages.

| Case | Measure | Guard against |
| --- | --- | --- |
| Kettlebell and other handles | Grip continuity, both attachments, width and visible gap in withheld views | Floating stubs, a solid arch or an invented bridge |
| Boot | Visible rim, depth into the cuff, agreement from above and the side | A false lid or a tunnel through the sole |
| Flat surfaces | Median and 95th percentile distance from a reference plane, tilt and coverage | A shifted plane or flattened objects |
| Cluttered bench | Visible gaps, false connections and retained object outlines | Dropping small objects to improve the average |
| Curved and thin surfaces | Cross-section width, surface variation and separation of opposing faces | Shrinkage, lost seams or a double shell |

**Test one recording at a time.** Run each method on the same input file, including the bench recordings ending `20-05-07` and `22-28-27`, the kettlebell, the boot and the rest of `tests/export/` as separate cases. Compare the same tracking sections and hold out the same camera angles for each method. Report any gain from recovering more sections separately from improvements within a section. Compare photo coverage, partial coverage and edge offsets together. A median photo score alone can improve when difficult areas vanish. For absolute accuracy, use known shapes or physical measurements. Smoothed depth is a correlated input.

**Test generalization explicitly.** Keep the same geometry and change its color, pattern, gloss, lighting, background and scale. Then keep the appearance similar and change the shape. Compare a real opening with a painted patch, a handle with a solid arch, and a raised object with a printed mark. Reserve entire objects, sessions and scenes for evaluation. Nearby frames of one scan are too similar to count as independent training and test cases.

Use measured shapes and [DTU’s structured-light references](https://roboimagedata.compute.dtu.dk/?page_id=36) for geometry, and [Booster](https://arxiv.org/abs/2206.04671) to stress-test matching on shiny or transparent materials. Neither replaces testing actual phone captures. Follow [ETH3D](https://www.eth3d.net/high_res_multi_view?metric=accuracy) by tracking accuracy and completeness separately. Evaluate reliability by checking whether high-confidence predictions really have smaller errors, including on surfaces the system rarely sees.

**Time and memory.** Measure live update latency and dropped frames, then time Stop to an exportable mesh on the same device. The new recording reports a live 95th percentile update of about 65 ms. It gives no complete finishing time. Compare cold and warm runs. Treat roughly twice the existing finishing time as a target for automatic processing. Reserve expensive comparisons for the optional Replay action.

**Lower priorities given past tests.** `CLAUDE.md` documents mixed or negative results from globally finer grids, wider prompt boxes, depth-only pose alignment, shifting photos against the first mesh, and replacing phone depth wholesale with SimpleRecon or MVSAnywhere. Avoid repeating these without a new hypothesis. New raw depth, higher photo resolution or new viewing angles would require fresh capture. Existing recordings support the local comparisons above.
