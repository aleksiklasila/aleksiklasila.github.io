# Speech recognition

`worker.js` turns Finnish speech into text on the device itself, so what is said never leaves the phone. `../speech-intent.js` then finds out what the text means for the game. When it was not heard clearly, the game helps to choose: more points than there are left, or a round that hardly ever comes up, is less likely.

The network is `finnish.*.bin` (one ONNX file in 8 bits, cut into four, 96 MB). It is downloaded once, when the user asks for it, and runs on the processor. It tells how likely each letter is for every 1/50 s of sound. `letters.js` looks for what was said in three ways and takes the first that fits the sound almost as well as plain letters do:

1. anything that can be said in the game (`grammar.js`),
2. loose words (`words.txt`, with how rare each is),
3. the letters as they come.

## Where the network comes from

It is [wav2vec2-base-fi-voxpopuli-v2-finetuned](https://huggingface.co/Finnish-NLP/wav2vec2-base-fi-voxpopuli-v2-finetuned) by Finnish-NLP (Apache 2.0), trained further and made smaller for this app. It was trained further with

- interviews of real people from 38 places in Finland: [Samples of Spoken Finnish](https://huggingface.co/datasets/GAIK-project/skn-finnish-dialects-asr) by the Institute for the Languages of Finland, CC BY 4.0,
- Finnish read aloud: [FLEURS](https://huggingface.co/datasets/google/fleurs) by Google, CC BY 4.0,
- darts talk by computer voices, made for this, with echo and other people talking mixed in.

The commonest words of `words.txt` were counted from the same texts.

## How well it hears

702 recordings of sentences said during a game (by twelve computer voices, two of which it was not trained with; a third of the recordings with echo and other people talking), next to the 442 MB network that was here before it:

| | This one | The one before |
|---|---|---|
| Entered right | 582 | 581 |
| Entered wrong | 29 | 31 |
| Other talk taken for a score | 0 | 0 |
| Number words found in 68 recordings of real people | 64 of 81 | 61 of 81 |

A third of those sentences were not used for training or tuning either one, and there it was 184 to 181 at first hearing. `grammar.js` was then widened with what was missed. On interviews of real people it gets 26 % of the letters wrong; before the interviews were added to its training it was 54 %, though the computer voices had shown no difference. A last set of 55 sentences, new to both and heard 234 times: 182 right and 13 wrong, and 169 and 9 with the one before. One bit of other talk was scored, in a loud room before anything had been thrown.

Then more ways to say a correction were added, and a long sentence may be a little less clear than a short one and still count (`LONGER` in `letters.js`). Another 55 new sentences, 234 recordings: 183 right and 13 wrong with that (180 and 13 without), and 208 and 6 after what was missed in them was put right too. Twenty minutes of real Finnish talk scored nothing. Training the network once more with louder talk in the background got more of the made-up voices right but fewer of the real people's numbers (60 of 81, not 64), so it was not taken in.

Real voices next to a real dartboard have not been measured.

A phrase of three seconds takes about half a second on three cores of a computer, and a second on one.

Several cores at once need headers that GitHub Pages does not send. `../isolate.js` adds them, and the page loads itself once more right after it is first opened.

A round goes in by itself only when it is clear enough. Otherwise the app shows what it may have been. One that went in with little certainty is heard once more, a little faster, and what it may be instead is offered.

`node darts/speech/test.js` checks the words without the network: tens of thousands of rounds, everyday sentences, every spoken Finnish number and its case endings.

`ort*` files are [ONNX Runtime Web](https://github.com/microsoft/onnxruntime) 1.31.1, MIT licence, Copyright (c) Microsoft Corporation.

## Darts hitting the board

A dart that hits the board is the loudest thing the microphone hears, and the network makes a word of it ("ohi", "peru"). `meter.js` knows such a thud: it starts at once, has no pitch and dies away evenly in a fifth of a second. It is cut out, and does not make the microphone less sensitive to a quiet voice after it. In a 208 second video of a real game from a phone (33 darts, one player, one room), whose sound it was made with, the thuds of the darts were recognised, but other noise, such as darts being pulled out, was still now and then heard as a word. The phone's own noise removal is off, because it is made for somebody close to the phone.

## Together with the camera

With the camera on (`stand.js`) the microphone stays open and nobody taps anything. `Voice.keep()` keeps it listening, `caller.js` says
what went in, and the microphone is deaf while it speaks. Each helps the other:

- The position of every dart tells which fields are how many millimetres away (`parts[i].near`). So "tupla viis" changes the dart that
  could be one, and a sum that differs from the camera's changes the one dart that explains it (`amend`, `explain`, `seen`).
- What clearly puts something right goes in at once, whatever the camera thinks: "ei, se oli seiska", "toka oli kakskyt", the whole round once more, or its sum.
- A dart that is called out before the camera finds it goes in at once, and the camera's dart is then taken for the same one. It goes in
  only if something has just moved at the board or was heard to hit something: otherwise somebody is saying what they aim at.
- Questions are answered aloud (`wish`, `Caller.tell`): "paljonko jäljellä?", "mitä heitän?", "mikä on tilanne?", and "uusintaottelu" when the game is over.
- What it could be instead is in the corner of the slot, and a tap swaps it (`offerInstead` in `index.html`). In the camera view it is in the column of the dart (`likely.js`).
- Nothing is taken back by voice. "Kumoa" is still understood, so that it is not taken for something else, but does nothing.
