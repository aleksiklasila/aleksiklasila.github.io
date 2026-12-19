# Selecting objects and reconstructing larger scenes

[Accuracy plan](README.md) · [Experimental roadmap](experimental-roadmap.md)

**Goal.** Capture once and export any subject, any combination of subjects and surfaces, or the whole scene. A boot should keep the same dimensions and placement whether exported alone, with its floor, or as part of a room. A tree should be selectable independently of the ground.

**Priority.** Reconstruct the scene as accurately as possible and aim for watertight objects and scenes. The same algorithm may achieve both. For printing, choose the closest valid solid even if the unseen surfaces need estimates. Where compromises remain, preserve access to the more faithful geometry.

## What each selection should preserve

| Selection | Include | Test for errors |
| --- | --- | --- |
| Boot alone | The exterior, rim, visible lining and underside where known | No table or floor triangles. No cap over the cuff. |
| Boot and floor | Both at their original scale and relative position | The sole meets the floor correctly. A missing underside does not flatten feet or tread. |
| Floor alone | Floor surfaces, including areas seen from other angles | No ghost of the boot. A patch hidden in every view remains an estimate. |
| Tree alone | The attached trunk, branches and supported canopy detail | No merged ground, nearby tree or invented wall of foliage. |
| Full room or house | Aligned structure, objects and remaining observed surfaces | No duplicate walls, missing unclassified geometry, plugged doors or fused furniture. |

**Proposed representation.** Keep one scene in meters. Give objects and surfaces persistent identities and record which observations support each region. Store grouping separately from the shape so a tree can be selected as one subject even across many map regions. An uncertain label must not cause the full scene to lose measured geometry.

**Proposed export.** Use a named [glTF node](https://registry.khronos.org/glTF/specs/2.0/glTF-2.0.html#nodes-and-hierarchy) per selected part in one GLB. Use the same scene transform for every export. Reimporting separate files together should restore the original layout without manual alignment. An assembly can contain multiple closed solids. A [geometric union](https://doc.cgal.org/latest/PMP_Boolean_operations/) is a separate operation that can fail at tangencies or erase useful contact boundaries. Do not join disconnected pieces just to make a single connected mesh.

## What limits the current scanner

`src/objects.ts` already reconstructs multiple candidates, but one receives the primary subject ID. `src/model.ts` only separates that subject from the surroundings. The current export loses the separate identities of other objects, walls and floor patches. `src/detail.ts` can also flatten or remove nearby triangles when replacing the subject. Preserve the observed scene before applying such changes.

**A close-up assumption limits object size.** The detailed subject and object proposal paths reject footprints wider than 0.7 m. The proposal path starts above a horizontal support plane and checks visibility against a share of sampled photos across the section. A tree, large cabinet or distant object visible only in one room can fail these assumptions. These limits apply to these refinement paths, not all depth capture.

**Recording and preview limits differ.** `src/recording.ts` caps capture and import at 2,400 frames or 192 MiB of recorded payload. At 10 samples per second the frame limit is about four minutes. `src/fusion.ts` limits the active map to 4,800 blocks and about 400,000 triangles. `src/frame.ts` rejects a pose translation component with magnitude at least 80 m. The preview can fill before recording stops.

**The existing recordings show why tracking matters.** I inspected the 13 ZIP files in `tests/export/` with the current `sections()` rule. Two split into four tracking sections each. The 16 December files ending `10-36-18` and `10-43-23` have 434 and 245 frames respectively. The first has no photos and the second has 82. The longest recording in this set lasts about 149 seconds. These files can test recovery after tracking loss. They do not establish whole-house accuracy.

## Methods to compare

### Identify objects across viewpoints

Use [MaskClustering](https://openaccess.thecvf.com/content/CVPR2024/papers/Yan_MaskClustering_View_Consensus_based_Mask_Graph_Clustering_for_Open-Vocabulary_3D_CVPR_2024_paper.pdf) as a reference for deciding when outlines in different photos belong together. [Any3DIS](https://openaccess.thecvf.com/content/CVPR2025/papers/Nguyen_Any3DIS_Class-Agnostic_3D_Instance_Segmentation_by_2D_Mask_Tracking_CVPR_2025_paper.pdf) starts from a useful view and tracks a region across frames. Both suggest ways to identify unfamiliar objects without a list of supported classes.

Combine masks with visible surface boundaries, depth order, motion between views and shared 3D positions. Assess how often a part is visible among cameras that could see it. A picture from another room is not evidence that the object is absent. Two identical boots still need distinct identities. Evidence that one boot rests on the floor does not make the floor part of it.

**Automatic selection with optional manual corrections.** Identify subjects automatically so the user can choose an object, group or full scene without tracing outlines or approving each result. A correction changes which surfaces belong to the selection. Keep the original scene geometry available.

**Proposed controls.** Tap in the model or a source photo to add a missed part or exclude an unwanted area. Allow splitting a mistaken group, joining pieces of one subject and undoing a correction. [Any3DIS supplementary research](https://openaccess.thecvf.com/content/CVPR2025/supplemental/Nguyen_Any3DIS_Class-Agnostic_3D_Instance_Segmentation_by_2D_Mask_Tracking_CVPR_2025_supplemental.pdf) describes point-guided 3D selection.

**Preserve the user’s intent.** Associate edits with the source views and 3D locations that support them. Transfer them across views only where the same surface is visible. If extended Replay changes the mesh, check the correspondence again. Flag ambiguous transfers for review. A feature missing from the geometry needs reconstruction before it can appear in the export.

### Preserve detail across a room or house

**Local detail and global scale.** [Panoptic Multi-TSDFs](https://arxiv.org/abs/2109.10165) uses separate volumes at different resolutions. [Voxel hashing](https://www.graphics.stanford.edu/~niessner/niessner2013hashing.html) allows inactive blocks to move out of working memory. Test fine reconstruction near detailed objects and coarser coverage on broad surfaces. Use measured detail, distance and uncertainty to choose resolution. Reconcile overlapping surfaces at different resolutions and check their seams.

**Longer recordings.** Keep bounded active data and save completed portions with the original camera poses, timing, matched depth and photos. Preserve the ability to recover a scan after interruption. Check storage limits and stop with a recoverable partial record if needed. Any change to how long the app keeps private recordings needs a separate decision.

**Phone-only Replay.** Keep enough of the scene on the Galaxy S24+ to align the current section with its neighbors. Reload fine detail from the local recording as needed. Test a full scene export and a single subject crossing two sections. Measure peak memory through the last export step and check for duplicated edges or lost detail at the joins. Desktop processing is deferred.

**Revisiting a place.** [BundleFusion](https://graphics.stanford.edu/projects/bundlefusion/) and [Open3D’s fragment registration](https://www.open3d.org/docs/latest/tutorial/reconstruction_system/register_fragments.html) motivate checking overlaps between sections, correcting drift only when multiple observations agree, and rebuilding affected areas. A [WebXR reset](https://www.w3.org/TR/webxr/#xrreferencespaceevent-interface) may supply a transform. Treat it as a candidate and verify it. Current automatic Replay chooses one tracking section. Simply appending all sections does not solve their alignment.

Reject ambiguous joins between similar corridors, blank walls or repeated doors. Retain the sections separately until a reliable overlap or manual reference establishes their placement. For recordings without photos, test geometric alignment separately. Earlier repository tests found that unconstrained depth-based pose corrections damaged photo alignment.

**One recording at a time.** A wide sweep and a close-up within the same recording can both improve the scene if they align reliably. Test whether a close-up improves local detail without shifting the wider scene. Joining separate saved recordings is deferred.

### Preserve tree structure

[Image-based Tree Modeling](https://cse.hkust.edu.hk/~quan/publications/tan-tree-siggraph07.pdf) distinguishes woody structure from foliage. Use this as a test of a general approach for thin, branching structures. Track connected branches across views while checking for wind and occlusion. Separate neighboring trunks. Evaluate trunk diameter, visible forks, branch continuity and gaps independently from canopy coverage.

Branches high above the camera and leaves that change position may lack stable observations. [ARCore’s depth guidance](https://developers.google.com/ar/develop/depth) identifies roughly 0.5–5 m as its most accurate range. A large map can combine many nearby views. It cannot supply observations of an unseen roof, hidden branches or the far side of a wall.

## How to judge the result

1. **Check accuracy before crediting closure.** Compare full and partial exports in scene coordinates, including scale, relative placement, visible edges and cross-sections. Reopen files to check that no selected part was dropped, duplicated or shifted.
2. **Check the interfaces.** Remove the boot, inspect the floor, then export both. Distinguish measured floor from any inferred patch beneath the sole. Repeat with touching objects, table legs, a tree base and a real doorway. A room with an open door should retain its passage.
3. **Check large-scale alignment.** Walk a loop through measured doorways, revisit a room from the opposite direction and deliberately break tracking. Record the error on return, long and short distances, duplicated objects, seams, memory, dropped frames and how much of the capture remains recoverable.
4. **Report closure separately.** Validate each intended solid and the overall assembly. Describe inferred backs, undersides and altered features. A deliberate crop is not evidence of a physical edge. If a solid needs an estimated thickness, place added geometry behind the measured surface where possible. Keep the scan available if that estimate affects accuracy.
5. **Measure selection quality before and after edits.** First test untouched results. Then separate two touching objects, add a disconnected but reconstructed part and exclude the floor from a boot. Track missed and unwanted surfaces, taps and time to correct. Check undo, repeat after extended Replay and reopen the exports. The full scene should still contain the floor and both objects at their original positions.
