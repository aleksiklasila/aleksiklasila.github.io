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

What was only half heard is heard once more, a little faster, and both hearings have a say. When it may have meant something else, that is offered.

`node darts/speech/test.js` checks the words without the network: tens of thousands of rounds, everyday sentences, every spoken Finnish number and its case endings.

`ort*` files are [ONNX Runtime Web](https://github.com/microsoft/onnxruntime) 1.31.1, MIT licence, Copyright (c) Microsoft Corporation.

## Darts hitting the board

A dart that hits the board is the loudest thing the microphone hears, and the network makes a word of it ("ohi", "peru"). `meter.js` knows such a thud: it starts at once, has no pitch and dies away evenly in a fifth of a second. It is cut out, and does not make the microphone less sensitive to a quiet voice after it. In a 208 second video of a real game from a phone (33 darts, one player, one room), whose sound it was made with, the thuds of the darts were recognised, but other noise, such as darts being pulled out, was still now and then heard as a word. The phone's own noise removal is off, because it is made for somebody close to the phone.

## The microphone that stays open

Nobody taps anything: `Voice.keep()` keeps it listening, with a camera or without. `meter.js` follows the sound all the time, tells speech from darts that hit the board (`Stand.thud`), and costs next to nothing. The network is asked only when somebody has said something and pauses for a quarter of a second, because the camera needs the same processor. The microphone is deaf while the caller (`caller.js`) speaks.

`letters.js` tells how well a text fits its sound (`clear`). What was said is mostly above 0.8, and what the network makes of a thud or of other talk near 0. One set of rules, `SpeechIntent.decide`, says what comes of it:

1. An order that is said alone is carried out: "kumoa", "palauta", "tyhjennä", "seuraava", "tauko", "jatka".
2. So is a correction ("toka oli kakskyt", "ei kun viis", "korjaus kuusi"), and a whole round or its sum.
3. A lone dart goes in when something has landed that is not in the round yet, or when no camera puts the darts in. Otherwise it is about the dart that the camera has just put in: right beside it the word wins, and what is far from it is only offered.
4. All the rest is talk. What was half heard, or was only offered, goes in when it is said again.

"Kumoa" takes back the last change that was made by voice, or else the last dart, or the turn change when nothing has been thrown yet. "Palauta" brings it back. "Seuraava" does nothing when the camera has changed the turn a moment ago. The players' names are in the grammar: "Aleksi" was heard as "yksi".

A phone that needs more than 0.9 seconds for a second of sound is too slow for this, and listens when the microphone is tapped. That is measured a few times at the start, and again with all that is heard, as the camera often starts at the same moment.

184 commands said by computer voices into the noise of a real room, on a simulated phone and not used for tuning: 154 were carried out right and 2 wrong (85 and 12 with the rules before these), half of them within about 0.6 seconds of the last word (0.85 before). "Kumoa" and the like worked 25 times out of 36 (never before). Most of what was missed was too quiet for the network. Seven minutes of real Finnish talk with thuds changed nothing.

## A small net for the orders

Said from three metres away with other noise in the room, a short word like "kumoa" is often too little for the large network. `orders.onnx` (2.2 MB, some hundredths of a second) knows only the orders: undo, redo, next player, a miss, three misses, clear, pause and go on. It hears the last two seconds of what is at most 2.6 seconds long, and `withOrder` in `letters.js` puts both together:

- When it is very sure, it is that order. For a word all by itself a little less is enough, for three misses and for clearing the round it is not, as they take the most away.
- When it is half sure and the large network has heard the same word or one close to it ("tunoa"), it is that order too. For clearing the round half sure is not enough: "mä nosta" was once taken for "nollaa".
- "Tunua" and "tonoa" are no words. Heard clearly they are "kumoa", unless the small one rules it out (`nearly`).
- A number or another order that the large network has heard stays, and so does what fits the sound well.

It was trained for this app with computer voices, stretched and shifted so that they sound like other people, in echo, room noise, thuds of darts and other talk. Four voices were kept out of the training. With them, 368 commands said into the noise of a real room, on a simulated phone (the limits in `withOrder` were chosen with the same commands, so the gain may be a little smaller elsewhere):

| | Without it | With it |
|---|---|---|
| Carried out right | 278 of 368 | 301 of 368 |
| Something else done | 5 | 6 |
| The same with somebody else talking at the same time, right | 114 | 126 |
| Something else done then | 0 | 0 |

64 minutes of simulated games with real Finnish talk all the time set off no order, with it or without. In 74 minutes of recorded talk with two darts in the board no order was set off either, but twice somebody said "viisi" and it went in as a dart. "Kumoa" and the like are right in 45 of 72 tries instead of 36: most of the rest is too quiet, or said by a computer voice that both networks find hard. It has not been measured with real people giving orders.

## Together with the camera

- The position of every dart tells which fields are how many millimetres away (`parts[i].near`). So "tupla viis" changes the dart that
  could be one, and a sum that differs from the camera's changes the one dart that explains it (`amend`, `explain`, `seen`).
- A dart that is called out before the camera finds it goes in at once, and the camera's dart is then taken for the same one.
- Questions are answered aloud (`wish`, `Caller.tell`): "paljonko jäljellä?", "mitä heitän?", "mikä on tilanne?", and "uusintaottelu" when the game is over.
- A tap on a dart opens it to be put right (`round.js`), and what it could be instead comes first there (`offerInstead` in `index.html`). A field that is said while it is open is about that dart. In the camera view the same is in the column of the dart (`likely.js`).
- What was put in by hand is changed by the open microphone only when somebody clearly puts it right.
