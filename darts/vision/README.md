# Dart detection

`darts.onnx` finds the board and the dart tips in a photo. `../vision-worker.js` runs it in the browser, so pictures never leave the device.

The network gets two pictures of the board, seen straight from the front: now, and before the last dart. It then marks only the new dart. Without a picture from before (all zeros) it marks every dart.

- In hand: `../vision.js` adds up looks from a moving phone. A tip stays on the same spot of the board, a flight does not. Three sure darts fill in the round at once.
- On a stand, or in a hand that stays about where it is: `../stand.js` watches for movement and scores each dart when it has landed. Pulling the darts out ends the turn.

To compare with the picture before, the new one is laid exactly on it (`settle` in the worker), and the board is followed as the phone slides. A new dart counts when it has been seen twice in the same place, three times within 2 mm of a wire. Within 5 mm of a wire five closer looks follow while it is already in the game (`closer`), and it is moved quietly if the middle of all the looks is at least 2 mm inside another field. What a player has tapped or said is not moved.

The board that the network finds is then laid on its own borders between light, dark and coloured fields (`snap`). On 300 labelled photos the tips are 2.66 mm off instead of 3.05 (median), but the share of right scores stays at 84.2%: what is left is mostly the network not seeing exactly where a tip ends. A rule that moved a tip into the black field when the dart was dark all the way to the wire was tried and left out: of 353 darts near a wire it got 289 right instead of 324.

With several phones in a shared game (`../online.js`) the host multiplies what each camera makes likely for a dart (`rank` in `../likely.js`) and takes the best field. What a player has tapped or said is not changed.

The first layer is split into two halves of three channels, because ONNX Runtime's WebGPU gave wrong results for one with six. The worker compares the graphics chip to the processor before using it.

`numbers.onnx` reads the numbers around the board, so that a tilted phone does not take the board for a turned one. It was trained on dartscribe photos and drawn number rings, and is shared under CC BY-SA 4.0 too. On 154 bullseyebot photos, kept out of its training, it picked the right turn on 153.

The network was trained from scratch on drawn boards and these photos:

- [dartscribe](https://huggingface.co/datasets/geforcefan/dartscribe) by Ercan Akyürek, CC BY-SA 4.0
- [bullseyebot](https://huggingface.co/datasets/newt0nDE/bullseyebot) by newt0nDE, CC BY 4.0
- [DeepDarts](https://ieee-dataport.org/open-access/deepdarts-dataset) by McNally et al., CC BY 4.0 (some photos of the second board, tips labelled automatically)
- 31 photos of a home board, and 3 of the 6 photos of the round below
- darts drawn in 3D onto photos of boards, about half of the last training step

`darts.onnx` is shared under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/).

## Accuracy on sessions kept out of training

One look at one photo. Whole rounds have one to three darts:

| Photos | Darts found | Right score | Whole round right |
|---|---|---|---|
| bullseyebot | 94% | 89% | 28 of 38 |
| dartscribe, cameras | 82% | 79% | 116 of 205 |
| dartscribe, phone | 87% | 84% | 111 of 162 |

With a picture from before the dart, 250 dartscribe pairs: 94% right score.

Rounds of three that would be filled in without asking (all three surer than 0.6, three looks at one photo):

| Photos | Filled in | Right of those |
|---|---|---|
| dartscribe, phone, 54 | 26% | 100% |
| bullseyebot, 38 | 61% | 87% |
| dartscribe, cameras, 200 | 15% | 94% |

In the app, phone on a stand: clips made of photos of 16 rounds, 48 darts, 47 noticed, 43 with the right score. 12 of the rounds are from dartscribe, 4 are darts drawn onto the home board.

From the low left: a 208 second video of a real game, 11 rounds and 33 darts, from a phone at the lower left (17° above the board) that slides a little all the time. Looking at a picture every 0.6 to 1 seconds, and sooner when something may be new, 29 to 30 darts come out right and no round is lost. The wrong ones are a few millimetres off across a wire, or a miss just outside the double. The way of following the board was made with this same video, so other rooms may do worse. The network itself was not trained again.

A second video of the same board from another place (178 seconds, a phone lower left and further away, with an arm in front at every change of turn) goes through the app with its nine finished turns coming out as nine rounds. How many of its darts are right has not been counted: the players call them, but not all of the calls can be made out. One rule of the microphone (a mere "ohi" does not wipe away a dart) was made after seeing it.

Home board, one round from 6 angles: 6 of 6 photos and 15 of 15 pairs right. 3 of the photos, and the board itself, were in training, so this says little about other boards.

The same types of darts were in the training photos. Darts that look different are found less often.

`ort*` files are [ONNX Runtime Web](https://github.com/microsoft/onnxruntime) 1.31.1, MIT licence, Copyright (c) Microsoft Corporation.
