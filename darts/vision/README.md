# Dart detection

`darts.onnx` finds the board and the dart tips in a photo. `../vision-worker.js` runs it in the browser, so pictures never leave the device.

`../vision.js` adds up looks at the board: the same picture turned and mirrored, and pictures from other angles. A tip stays on the same spot of the board, a flight does not.

The network was trained from scratch on drawn boards and these photos:

- [dartscribe](https://huggingface.co/datasets/geforcefan/dartscribe) by Ercan Akyürek, CC BY-SA 4.0
- [bullseyebot](https://huggingface.co/datasets/newt0nDE/bullseyebot) by newt0nDE, CC BY 4.0
- [DeepDarts](https://ieee-dataport.org/open-access/deepdarts-dataset) by McNally et al., CC BY 4.0 (some photos of the second board, tips labelled automatically)
- 31 photos of a home board

`darts.onnx` is shared under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/).

## Accuracy on photos kept out of training

| Photos | Darts found | Right score | Whole round right |
|---|---|---|---|
| Home board, 9 photos of 2 rounds* | 21 of 22 | 21 | 7 of 9 |
| bullseyebot, 42 photos | 98 of 101 | 83 | 27 of 42 |
| dartscribe, 60 photos | 63 of 77 | 57 | 46 of 60 |
| DeepDarts second board, 70 photos (automatic labels) | 84 of 106 | 70 | 42 of 70 |

\* Measured before the final training step, which also used these photos.

The table is for one look at one photo. Adding looks up, with the same network:

| Photos | One look | One photo, five looks | Angles added up |
|---|---|---|---|
| Home board, one round from 6 angles | 2 of 6 | 4 of 6 | 15 of 15 pairs |
| dartscribe, 83 photos with two darts* | 29 of 83 | 34 of 83 | 40 of 51 sets of three cameras |

\* Whole rounds right. Some of these photos may have been in training, so compare the columns, not the totals.

The same types of darts were in the training photos. Darts that look different are found less often.

`ort*` files are [ONNX Runtime Web](https://github.com/microsoft/onnxruntime) 1.31.1, MIT licence, Copyright (c) Microsoft Corporation.
