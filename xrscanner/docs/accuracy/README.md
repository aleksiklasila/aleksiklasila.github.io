# XR Scanner accuracy improvements

**Real-world accuracy comes first.** Aim for watertight objects and scenes with as little change to the actual shape as possible. Keep real openings, recesses, clearances and thin parts. A reconstruction may combine accuracy and closure in one method or compare alternatives. Neither a fixed sequence nor a retry loop is required.

Use the same approach across shapes, scales, materials, lighting and colors. Learn which methods help from the scan evidence. The examples below are tests. They do not assign an algorithm to an object or part.

## In scope

- Maximize accuracy from a single recording. Use the views and depth captured in that session for live scanning, automatic finishing and extended Replay.
- Run the full workflow on the Galaxy S24+, including optional extended Replay, solid reconstruction and export. All scan processing stays on the phone.
- Reduce bumps on flat surfaces.
- Keep real openings, such as the top of a shoe, from filling in.
- Capture the shapes and gaps between objects on a cluttered table.
- Preserve thin parts, including the grip and both attachments on the 10 kg kettlebell in `xrscan-2026-12-18T22-15-23.zip`. Keep the space under the grip open.
- Reduce lumps on curved objects while retaining their size, shape and surface detail.
- Combine useful results from different views, algorithms and models. Let the choice vary within one object and change as more evidence arrives. Preserve reliable measurements.
- Automatically identify and separate selectable subjects, including individual objects and surfaces such as floors and walls. Let users correct a selection if needed.
- Export one subject, any combination of objects and surfaces, or the whole scene. Preserve their dimensions and relative placement.
- Support both close-ups and larger scenes, including trees, rooms and houses. Keep local detail while maintaining alignment over longer scans.
- Aim for watertight solids for each subject, selected group and full scene. Preserve real openings and use inferred geometry only where necessary. When no watertight result fully preserves the measured shape, provide the closest valid solid for uses such as 3D printing.

## Examples of the intended result

| Export | What should survive |
| --- | --- |
| Boot alone | The rim, interior and exterior. No floor attached. |
| Boot and floor | Both retain their shared position and contact. Other objects stay out. |
| Tree alone | Visible branches stay connected to the trunk and separate from the ground. |
| Whole room or house | Aligned structure and contents, including geometry the scanner could not identify. Doorways stay open. |

## Processing preferences

**Live scanning.** Keep capture responsive on a Galaxy S24+. Use cheap signals to identify gaps in coverage and retain useful views even where the live mesh misses a surface.

**Automatic finish.** Aim for today’s finishing time. Roughly twice as long is acceptable if accuracy improves. A tenfold delay is too long.

**Optional extended Replay.** A separate button starts the heavier processing on the phone. There is no fixed time limit. Keep the quick result available. Test running models one at a time and saving progress between groups of views so an interruption costs less work. Implementation belongs in a later session.

## Research findings

**Proposed approach.** A small learned model predicts which methods are worth running for each region. After they run, a second decision estimates which results fit the observations. Combine estimates of the same surface. Keep conflicting shapes separate until other views can distinguish them.

**What to compare on the S24+.** Start with a small model that reads measurements such as how well views agree. Test whether image features improve its choices. In optional Replay, compare heavier reconstruction models and try a small language model for choosing the next processing step. Keep the choice open and judge by final shape, elapsed time and memory use.

**Proposed quality rule.** Check the location, width and depth of real openings, thin parts and clearances as well as overall shape. A closed result that seals a verified opening cannot count as an accurate reconstruction.

**Last resort for printing.** Choose the best available watertight result with the least damage to verified features and dimensions. Prefer preserving a passage with a small local adjustment over closing it. A single method or several methods can deliver this result.

**Proposed export behavior.** One model suffices when it meets both goals. If the solid materially differs, retain the most accurate scan and offer a separate watertight version with the affected areas identified. Never describe a file as watertight unless the exported geometry passes validation.

**Proposed verification.** Reopen exported files, compare positions and dimensions across selections, and test how well each method recovers deliberately hidden surfaces. Report changes to measured regions separately from estimates of unseen surfaces.

**Evidence so far.** The current sampler retains useful views of both the boot and kettlebell. Adjacent patches of the boot lining pass or fail the texture test in the same frame. The kettlebell’s visible gap can look like raised foreground in the depth data. These findings point to combining local evidence and protecting observed empty space.

**First experiments.** Compare every candidate from the same camera angles and count missing surfaces. Trace the first stage that loses real geometry or adds a false surface. Test visibility checks and alternative depth estimates separately and together. If cleanup or export destroys a good feature, fix that stage first.

**When to train a selector.** Check whether the best available methods actually recover different regions well. If they do, compare learned selection with simple confidence scores, each single method and all methods running together. Judge the exported shape on unseen scenes and measure the cost on the phone.

## Experimental roadmap and research

- [XR Scanner accuracy experiments in priority order](experimental-roadmap.md)
- [XR Scanner reconstruction algorithms and scan evidence](reconstruction-algorithms.md)
  - [Recovering shape in dark or textureless areas](textureless-surfaces.md)
- [Selecting objects and reconstructing larger scenes](objects-and-scenes.md)

## Deferred

- Desktop processing may be explored later. The phone must be able to finish a scan on its own.
- Combining separate recordings, such as a room scan and a later close-up, is a possible future feature.

## To verify on the phone

- How often does automatic selection work without help? When a correction is needed, check that it carries through Replay and export without removing anything from the full scene.
- Which combinations improve the final shape on the target Galaxy S24+ in mobile Chrome? Device timing and memory tests are still needed.
