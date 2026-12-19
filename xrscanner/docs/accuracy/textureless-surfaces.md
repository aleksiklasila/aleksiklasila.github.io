# Recovering shape in dark or textureless areas

[Accuracy plan](README.md) · [Experimental roadmap](experimental-roadmap.md)

**General principle.** Use the regions that provide reliable evidence in each view, whatever their color or material. Match visible detail across camera angles, test the space in front of those matches, then use learned geometry to propose solutions where the observations leave gaps. The boot illustrates the method. Its particular colors, coordinates and dimensions are not inputs to a decision rule.

This is a research proposal. The measurements below describe the inputs and existing selection rules. No reconstruction algorithm was changed or tested.

## What is still visible in the boot scan

`tests/export/xrscan-2026-12-18T20-01-51.zip` has 137 photos. The current reference selection keeps 64. It skips example frames 30, 93 and 409, but frames 27, 90 and 406 show similar views into the cuff. These three and the six views below all belong to the usual 60 stereo reference images.

**The texture varies sharply within one photo.** At each marked spot I checked 169 overlapping windows against the scanner’s current texture rule. More passing windows means the area has enough local contrast to try a match. A match can still select the wrong surface.

| Frame | Shadowed lining, center (x, y) | Pass | Lit lining, center (x, y) | Pass |
| --- | --- | ---: | --- | ---: |
| 51 | (106, 244) | 0/169 | (164, 244) | 169/169 |
| 78 | (116, 190) | 0/169 | (79, 190) | 169/169 |
| 412 | (81, 111) | 0/169 | (135, 111) | 169/169 |

Other promising lit patches include frame 39 at (171, 259), 45 at (180, 269) and 84 at (84, 125). All 169 windows passed at each spot. These examples show where to look. They need a correspondence check before they can support a 3D point.

**A larger square alone gives little help.** In frames 27, 90 and 406, central patches at (126, 225), (93, 110) and (100, 96) each gave zero passes with the current 7 × 7 windows. In a sensitivity check, 15 × 15 windows still gave zero. At 31 × 31 only frame 90 showed any passes, 18 out of 169. Large squares can also mix the cuff with the interior.

**Method.** The checks use the repository’s JPEG decoder for replay and `src/reference.ts` grayscale values. Coordinates are zero-based from the upper left of each 236 × 512 photo. Each spot is a 13 × 13 set of window centers. `src/mvs.ts` requires a population standard deviation of at least five grayscale levels. Counts are descriptive, not independent samples or a performance score. The examples were picked by eye.

## Four separate limits in the current scanner

1. **Texture.** When this check fails, the current stereo search cannot select a depth at that reference pixel. A wider search alone will not change this. Lowering the threshold may promote sensor noise and JPEG artifacts.
2. **Range.** Stereo tests distances from 0.50 to 1.10 times the first mesh depth. It also rejects differences smaller than three times the estimated relative noise. Above about 3.33% noise, even the farthest candidate cannot pass on the deeper side. This is a consequence of the current settings, not a measured noise value for the boot. A missing mesh depth also leaves no starting point.
3. **Agreement.** The default check needs four other estimates of the same point. Several good photos of different parts of the lining do not satisfy it. A moving highlight or a repeated fabric pattern can create ambiguous matches. Check whether each camera can actually see the point.
4. **Applying the result.** The photo correction in `mvs_splat` only moves a valid depth sample closer. A deeper estimate needs a separate path that tests free space and the interior wall. A global switch to the farthest point would cut through real foreground objects.

## Ways around the limits using saved photos

### Use the part of the lining that has texture

**Select pairs by what they can resolve.** For the lit spot at (164, 244) in frame 51, the phone reports 693 mm. Projecting that ray at 693 and 743 mm with the saved poses shifts its predicted position by 1.2 pixels in frame 45, 3.4 in frame 60 and 10.3 in frame 84. The 50 mm difference is illustrative. Neither depth is a verified location.

The project notes prior typical photo misalignment of about 1.6–3 pixels on other scans. The first pair may be hard to distinguish. In frame 84 the first projection falls near (20, 244), outside the visible cuff interior. The large shift is useless if the rim blocks the patch. Frame 60 is omitted as a stereo reference by the default sweep but remains a possible source photo. Test visibility across the depth interval before ranking these views.

**Match a region with an irregular boundary.** Use reliable nearby features on the same side of an edge. Reject a patch if it crosses the cuff, jumps onto the floor or is hidden in another view. [DVP-MVS](https://arxiv.org/abs/2412.11578) combines depth edges with visibility. [DVP-MVS++](https://arxiv.org/abs/2506.13215) adds surface directions and highlight handling. A smaller experiment can use existing camera poses, edge maps and depth confidence before testing extra models.

**Separate lighting from shape.** Compare coarse brightness changes and persistent edges across the photos. Test whether a real surface gives a stable match over several view pairs. [Sharma and Cheong](https://openaccess.thecvf.com/content_ECCV_2018/papers/Aashish_Sharma_Into_the_Twilight_ECCV_2018_paper.pdf) study low-light stereo using image structure. Simply multiplying brightness cannot restore detail lost to clipping or compression.

### Preserve the space in front of a verified surface

**Use positive evidence for empty space.** When multiple cameras locate the same patch of lining behind the current mesh, each unobstructed line of sight gives evidence for the space in front of that patch. Leave a margin for uncertainty near the rim and the endpoint. A dark patch alone supplies no such evidence.

[Shan et al.](https://openaccess.thecvf.com/content_cvpr_2014/papers/Shan_Occluding_Contours_for_2014_CVPR_paper.pdf) keep reconstructed surfaces out of observed free space with a soft constraint. Adapt that idea locally. Score a shallow cover and several recessed alternatives against the same views. Carry the constraint through smoothing and object replacement so later processing cannot seal a supported recess.

| Evidence | What it can justify | What remains unknown |
| --- | --- | --- |
| A wood grain feature visible through a grip matches the floor in other views | The path to that feature must stay clear in views where the match is valid. | The grip still needs both attachments and a thickness estimate. |
| A lining patch is visible below the cuff | The opening extends at least to that patch along the verified rays. | The position of the sole and the shape behind the lining remain unknown. |
| A region is black, blurred or hidden from every angle | Preserve uncertainty and check nearby views for support. | Neither a solid cap nor a deep tunnel follows from darkness. |

### Estimate the parts between supported measurements

**Local shape estimates.** Where several points bound a small gap on the same wall, compare a smooth curved patch with the current mesh. Anchor the patch at measured points, respect the rim and reject it if it crosses a verified line of sight. A bounded interpolation is an estimate. Never extend it all the way to an unseen bottom based on smoothness alone.

**Normals and shading for extended Replay.** [MonoSDF](https://arxiv.org/abs/2206.00665) uses predicted depth and surface directions as guidance. [Xu et al.](https://openaccess.thecvf.com/content_cvpr_2014/papers/Xu_Recovering_Surface_Details_2014_CVPR_paper.pdf) refine a coarse surface using shading. Test predicted directions only where they agree across independent views in world coordinates. Keep scale and location tied to observed geometry. These cues can be misleading on glossy plastic, dark fabric or printed patterns.

**When no patch matches well**, let the optional extended pass propose alternative depths from groups of posed photos. Compare them with geometric estimates, depth and outlines. Check predictions from distinct camera groups. Keep unresolved areas distinguishable from measured surfaces even when one algorithm estimates both shape and closure.

**Last resort for a solid object.** Preserve clear paths to the observed lining and fit a plausible inner end within the outer shell. An inferred bottom remains an estimate. A cap over the mouth fails the accuracy test. For a required solid export, retain the closest valid closed result and disclose any unavoidable loss of shape compared with the accurate scan.

## When a new capture can add information

**Lowest effort.** Try steady diffuse light directed into the opening and several viewpoints with sideways motion while retaining the rim in the frame. Include a wider pass linking the close views to the whole object. Avoid relying on repeated frames from one position. Compare the number of usable views and matches inside the opening before judging the finished mesh.

**Preserve selected camera detail.** `src/camera.ts` limits the long edge to 512 pixels. Compare selected sharper photos saved at a larger size against those same frames downsampled to 512. Keep the same low-resolution overview for coverage and load detailed crops only where needed. More pixels help if the source actually contains detail. Check capture latency, memory, file size and any dropped frames.

**Test raw and smoothed depth separately.** The [WebXR depth specification](https://www.w3.org/TR/webxr-depth-sensing-1/) allows a requested depth type. Confirm the returned type. [ARCore’s raw depth documentation](https://developers.google.com/ar/develop/c/depth/raw-depth) notes gaps and lower confidence in areas with little texture. The browser recording does not include a native confidence image. Compare boundary accuracy and missing areas together.

**Optional controlled lighting.** A fixed projected pattern can add trackable features to plain, matte surfaces if it stays fixed relative to the object. [Random-dot structured light](https://openaccess.thecvf.com/content_ICCV_2017_workshops/papers/w35/Donlic_On_Tablet_3D_ICCV_2017_paper.pdf) uses calibrated equipment. A separate [camera and light method](https://openaccess.thecvf.com/content/CVPR2021/papers/Cheng_Multi-View_3D_Reconstruction_of_a_Texture-Less_Smooth_Surface_of_Unknown_CVPR_2021_paper.pdf) explicitly models a light moving with the camera. Neither setup is assumed available through WebXR. These are exploratory options for fresh scans.

## What would count as progress

Compare the current result with view selection alone, then with matching restricted to visible regions, then with protected free space. Keep the photo count fixed for the first comparisons. Use extra photos only in a separate extended Replay trial.

Hold out distinct camera angles before selecting references. Check the visible cuff, lining and gap in those photos. Include a dark, flat printed patch as a negative control and a known-depth recess as a positive control. Report the depth error of any inferred closure separately. Reject a method that hollows the printed patch or caps the visible recess.
