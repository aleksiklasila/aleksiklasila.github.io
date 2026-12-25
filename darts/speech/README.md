# Speech recognition

`worker.js` turns speech into text on the device itself, so what is said never leaves the phone. `../speech-intent.js` then finds out what the text means for the game.

The network is [Parakeet Ultra](https://huggingface.co/moondream/parakeet-ultra) by Moondream, based on [Parakeet TDT 0.6B v3](https://huggingface.co/nvidia/parakeet-tdt-0.6b-v3) by NVIDIA. It knows 25 languages, English and Finnish among them, and finds out by itself which one is spoken. It is downloaded once (442 MB) from Hugging Face when the user asks for it:

- encoder in 4 bits for WebGPU: [ryusei-46/parakeet-ultra-ONNX-WebGPU](https://huggingface.co/ryusei-46/parakeet-ultra-ONNX-WebGPU), CC BY 4.0
- decoder in 8 bits: [Olicorne/parakeet-tdt-0.6b-v3-ultra-onnx](https://huggingface.co/Olicorne/parakeet-tdt-0.6b-v3-ultra-onnx), CC BY 4.0

It runs on the graphics chip, or on the processor where there is no WebGPU. `vocab.txt` comes from the first of these.

## Right on the first try

460 recordings of rounds made up after the word lists were ready, in Finnish, with twelve artificial voices (two of them robotic, and hardest to hear). The first version of the word lists got 356 of these right:

| Speech | Entered right | Right one offered to choose from | Entered wrong |
|---|---|---|---|
| Clear | 204 of 230 | 14 | 6 |
| With echo and loud talk around | 191 of 230 | 21 | 9 |

What was missed then has been worked on since. English does better: 305 of 320 in the last test, which was also used for tuning.

A sound is heard up to three times: alone, after a short Finnish clip (`finnish.pcm`, only when the app is in Finnish) and after the round before it. A single short word ("viis") says too little about the language, and what comes before it settles that. If the first two agree, the third is skipped. Without WebGPU this would take too long, so there a longer sound is heard only once, after the Finnish clip. The table is for WebGPU.

`finnish.pcm` is an artificial voice, made with [Supertonic](https://huggingface.co/Supertone/supertonic-3): "Tripla kakskyt, viisi ja ykkönen. Kuuskytkolme."

A round goes in by itself only when it is clear enough. Otherwise the app shows what it may have been.

`node darts/speech/test.js` checks the words without the network: tens of thousands of rounds, everyday sentences, every spoken Finnish number and its case endings.

`ort*` files are [ONNX Runtime Web](https://github.com/microsoft/onnxruntime) 1.31.1, MIT licence, Copyright (c) Microsoft Corporation.
