# Speech recognition

`worker.js` turns speech into text on the device itself, so what is said never leaves the phone. `../speech-intent.js` then finds out what the text means for the game.

The network is [Parakeet Ultra](https://huggingface.co/moondream/parakeet-ultra) by Moondream, based on [Parakeet TDT 0.6B v3](https://huggingface.co/nvidia/parakeet-tdt-0.6b-v3) by NVIDIA. It knows 25 languages, English and Finnish among them, and finds out by itself which one is spoken. It is downloaded once (442 MB) from Hugging Face when the user asks for it:

- encoder in 4 bits for WebGPU: [ryusei-46/parakeet-ultra-ONNX-WebGPU](https://huggingface.co/ryusei-46/parakeet-ultra-ONNX-WebGPU), CC BY 4.0
- decoder in 8 bits: [Olicorne/parakeet-tdt-0.6b-v3-ultra-onnx](https://huggingface.co/Olicorne/parakeet-tdt-0.6b-v3-ultra-onnx), CC BY 4.0

It runs on the graphics chip, or on the processor where there is no WebGPU. `vocab.txt` comes from the first of these.

## Right on the first try

| Speech | Finnish | English |
|---|---|---|
| Artificial voices | 169 of 190 | 176 of 184 |
| The same with echo and loud talk around | 151 of 190 | 164 of 184 |

Each round is heard twice, alone and after the round before it, because a single short word ("viis") says too little about the language.

The word lists of `speech-intent.js` were tuned with these, so expect somewhat less from new voices.

`ort*` files are [ONNX Runtime Web](https://github.com/microsoft/onnxruntime) 1.31.1, MIT licence, Copyright (c) Microsoft Corporation.
