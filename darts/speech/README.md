# Speech recognition

`worker.js` turns speech into text on the device itself, so what is said never leaves the phone. `../speech-intent.js` then finds out what the text means for the game. When it was not heard clearly, the game helps to choose: more points than there are left, or a round that hardly ever comes up, is less likely.

The network is [Parakeet Ultra](https://huggingface.co/moondream/parakeet-ultra) by Moondream, based on [Parakeet TDT 0.6B v3](https://huggingface.co/nvidia/parakeet-tdt-0.6b-v3) by NVIDIA. It knows 25 languages, English and Finnish among them, and finds out by itself which one is spoken. It is downloaded once (442 MB) from Hugging Face when the user asks for it:

- encoder in 4 bits for WebGPU: [ryusei-46/parakeet-ultra-ONNX-WebGPU](https://huggingface.co/ryusei-46/parakeet-ultra-ONNX-WebGPU), CC BY 4.0
- decoder in 8 bits: [Olicorne/parakeet-tdt-0.6b-v3-ultra-onnx](https://huggingface.co/Olicorne/parakeet-tdt-0.6b-v3-ultra-onnx), CC BY 4.0

It runs on the graphics chip, or on the processor where there is no WebGPU. `vocab.txt` comes from the first of these.

## Right on the first try

928 recordings of rounds from simulated games, made after the word lists were ready, in Finnish, with twelve artificial voices (two of them robotic, and hardest to hear), heard as with WebGPU:

| Speech | Entered right | Right one offered to choose from | Entered wrong |
|---|---|---|---|
| Clear | 444 of 464 | 3 | 5 |
| With echo and loud talk around | 426 of 464 | 22 | 13 |

What was missed then has been worked on since. English does better: 305 of 320 in the last test, which was also used for tuning.

In Finnish a sound is first heard after one Finnish word (the end of `finnish.pcm`): a single short word ("viis") says too little about the language, and what comes before it settles that. If the result is not sure, it is heard alone as well, and then after the round before it. If the app would still have to ask, the choices appear and the sound is heard once more, a little faster; when both put the same round first, it goes in. A round that went in with little certainty is heard again too, and if it is surely another one that way, the app asks. In English it is heard alone first, and not once more. Without WebGPU one look takes seconds, so it is heard only once speaking pauses, and with a single processor core at most twice. That got 856 of the last 928 recordings right, 23 wrong; hearing them as above 867, 13 wrong.

Several cores at once need headers that GitHub Pages does not send. Where there is no WebGPU, `../isolate.js` adds them, and the page loads itself once more right after it is first opened. That more than halves the time of a look.

`finnish.pcm` is an artificial voice, made with [Supertonic](https://huggingface.co/Supertone/supertonic-3): "Tripla kakskyt, viisi ja ykkönen. Kuuskytkolme."

A round goes in by itself only when it is clear enough. Otherwise the app shows what it may have been.

`node darts/speech/test.js` checks the words without the network: tens of thousands of rounds, everyday sentences, every spoken Finnish number and its case endings.

`ort*` files are [ONNX Runtime Web](https://github.com/microsoft/onnxruntime) 1.31.1, MIT licence, Copyright (c) Microsoft Corporation.
