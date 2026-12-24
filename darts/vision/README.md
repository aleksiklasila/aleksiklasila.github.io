# Dart detection

`darts.onnx` finds the board and the dart tips in a photo. `../vision.js` runs it in the browser, so photos never leave the device.

The network was trained from scratch on drawn boards and these photos:

- [dartscribe](https://huggingface.co/datasets/geforcefan/dartscribe) by Ercan Akyürek, CC BY-SA 4.0
- [bullseyebot](https://huggingface.co/datasets/newt0nDE/bullseyebot) by newt0nDE, CC BY 4.0
- [DeepDarts](https://ieee-dataport.org/open-access/deepdarts-dataset) by McNally et al., CC BY 4.0 (some photos of the second board, tips labelled automatically)

`darts.onnx` is shared under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/).

## Accuracy on photos kept out of training

| Photos | Darts found | Right score |
|---|---|---|
| bullseyebot, 42 photos | 96 of 101 | 83 |
| dartscribe, 60 photos | 64 of 77 | 54 |
| DeepDarts second board, 70 photos (automatic labels) | 81 of 106 | 67 |

The same types of darts were in the training photos. Darts that look different are found less often.

`ort*` files are [ONNX Runtime Web](https://github.com/microsoft/onnxruntime) 1.31.1, MIT licence, Copyright (c) Microsoft Corporation.
