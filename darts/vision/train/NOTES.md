# Notes for whoever goes on with the dart camera

Goal: the right field for every dart, also from a phone low on a stand, in bad light, with darts beside wires, on black fields, over each other and outside the board.

## What was found

- The app's network of 25 December gets 93 to 97% of the dartscribe pairs right in one look, but only 62 to 68% on the DeepDarts boards (wire numbers, like the player's own board) and on darts drawn there from a low angle. In a quarter to a third of those the tip is more than 12 mm off: the dart is lost already in the first look, not only a millimetre wrong at a wire.
- Typical fault: the tip is on a black field and hardly shows, while the barrel crosses the white field beside it (10 is taken for 6). The white field wins.
- Darts outside the board are mostly not noticed at all.
- On two real videos of games the app of 25 December gets 59 of 61 darts right, but the way it follows the board was made with those two. They say little about other rooms. The videos are private and are not in this repository.
- Listen to what the players call before trusting an answer read from a video by eye: three "wrong" darts of the new net were right.
- The drawn games' answers were 0.5 to 1.2 mm off, as the board photos under them do not lie exactly. `lay.py` fits the fields by their colours, `rekey.py` writes the answers again. The old app then gets 14 of 33 rounds, not 13; the new one still 27.
- Against the right places (`err.py`, `local.py`) a tip is 0.6 mm off in the middle case, the board under it 0.8 mm, and 0.55 mm after `offAt`. So the board is as large a part of what is left as the tip.
- Drawn games with a phone that stands still hide faults. Real phones sway: `sway.py` moves the picture, and playing the same recording at several phone speeds and from many starting moments (`jit.sh`, `speeds.sh`) showed darts that got lost or came from nowhere in one run out of ten.
- Phantom darts have few causes, always the same: the flight of a dart that has just landed, the edge of the board when the phone has moved since the empty picture, a dart that another one hid for a moment, and what moves while the darts are pulled out. Each now has its own rule in `standStep`.
- A dart that touches the rim and falls is seen there for a moment. When it vanished the app took it for pulled out and skipped a player. A faint guess past the doubles ring does not count any more, as a dart there scores nothing, and nothing ends a turn in its first five seconds.
- The rule that a new dart must differ from the empty board threw away dark tips on dark fields, and the shadow of the flight was then taken for the dart. It may only be asked where the picture before differed from the empty board.
- Three more ways to lose a dark dart on a dark field: it changed each block of the small picture too little, a faint one that came just before a clear one was taken for its flight, and one seen only once was forgotten when the next dart was counted.
- Looser rules for dark darts let in a made-up dart at the rim of a real game, and a guess that was never surer than 0.8. A faint one must now be 97% sure. Play the real games after every rule that lets more in.
- Is a dart in a group still there? The close-up points at one tip only, often a neighbour's. Asking for a tenth of what it sees at the dart's own place was too little: an arm in the picture gives that by chance, and pulled darts stayed in. What counts is its share once the neighbours are left out: 45% to 63% for darts that are there, 13% at most with an arm in the way.
- One dart must not become two. It happened as it landed (seen in two places 25 mm apart) and beside a wire (the looks could not agree on one of two places 13 mm apart). Only keeping new darts 16 mm away from old ones lost a real one that was 8 mm away.
- The round can not be over while two of its darts are still seen in the board (`stay` in `../../turn.js`).
- Two darts close in time: the second was in the picture from before when the first had been made sure of, and was never looked at again. A look next to the empty board after each new dart finds it.
- Letting the close-up net judge the first net's faint spots on the number ring too was no better: one drawn game got two darts worse, none better by more than one.
- Count the extra rounds (`score.py`) as well as the darts: a made-up miss does not show in the darts, but it skips a player.
- Any new rule about turns has to be played on both real games: a flight seen in front of the board was once taken for a dart in the wall, and ended the round when the next dart hid it.
- The page tests must be run on the code that is published. Once they ran on an old copy for hours.
- Bringing every picture to the light of the empty board cost darts in recordings where the light never changed (482 instead of 487 of 488), as each picture lost a little sharpness. Done only when the picture would otherwise count as hidden, it costs nothing.
- A dart of an old round that hangs in the wall kept the list of hidden darts alive, and new darts near those places were ignored. The list now holds this round only.
- Alter the real recordings (darker, changing light, less sharp, smaller, tilted) and play them again: each kind showed a fault that the originals hide.
- The nets were sure of a double 10 on an empty board, in several recordings at the same place, with nothing changed in the picture there. Trust in the nets alone is not enough: something must have changed too.
- "No new dart while old ones are still in" was tried as a strict rule and cost real darts (480 of 488), as an old one is often believed to be there for a while after it is gone.
- Play the recordings from many different moments and at slow speeds, not only from the beginning: a missed first turn change, a flight counted as a second dart and a miss before a dart showed only there and in the browser.
- How much has changed right around a spot tells the wires of the double ring (10 cells at most) from a dart (18 or more in 430). How much has changed on the whole board does not, when another dart has just landed.
- When the two close-up nets do not agree, the spot is often wrong (4 of 6). Counting it all the same would be quicker, but not right.
- A dark room has to be made from less light, that is by multiplying, with grain added after the video is decoded (`DARK` in `sim.js`). Copies made with a gamma curve, and with grain that the video file freezes, led to the wrong cure: brightening with a curve found 90 of 112 darts, multiplying 107 to 110.
- Four frames added up for each look in a dark room: 83 of 112, not 90. Slower, and no better.
- How sure the nets are says little about most mistakes. Only near-ties do: 4% of the darts are below 70%, and 3 of 7 wrong ones were among them.
- The drawn darts are put half of them within 0.7 mm and 95% within 2.3 mm (`offs.py`). The board's own place is 0.3 mm off. What is far off is always a tip behind another dart.
- To tell a pulled out dart from a new one by asking the nets with the two pictures swapped: no. Dark darts give up to 0.77 the wrong way round.
- "Nothing new next to a dart for a second" has to be counted from when it was first seen, not from when it was counted: a dark dart can take seconds to be sure, and the next one was swallowed (488 -> 482 darts).
- The picture turned by two fields in place of the empty board (`byItself`): of 132 new darts both nets saw 115 in the same place. As a place it is worse than the usual look (half within 0.53 mm instead of 0.41, 95% within 2.5 instead of 1.3), so it is only asked whether there is a dart. Asking it in the first look of all made slow phones miss the next throw: one such look per quiet picture.
- The recordings with the inside of the board turned (`spin.py`) have to be made with care. What looked like made-up darts at first were flights that had been left behind on the numbers: red lies between black and white, so it has to be found by its colour. Darts cut in two at the ring counted as two.
- How much a new spot has changed right at its tip does not tell a real miss beside the board from a false one (0.0 to 2.3 for real ones, 0.2 for false ones).
- A place where a dart was lost swallowed new darts for rounds after. It is forgotten after 15 seconds now.
- Of 50 darts that were still being made sure of when somebody stepped in front, over 97% sure in two looks or more, 35 were real and never counted, and the others had just been. That is worth a rule.
- In whole games most lost darts were not the net's fault but the rules' around it: after the darts were pulled out the board was taken for hidden, a dart the first net did not see was taken for gone, marks in the wall for missed darts.

## Data

`get.py` fetches the open photo sets, `prep.py` lays each photo straight (768 px, board from the front) and pairs it with the one before the dart.

- dartscribe: three fixed cameras and a phone, 27 sessions, pictures with 0, 1, 2 and 3 darts. The camera labels are 3 to 6 mm off now and then, the phone labels 1 to 2 mm.
- DeepDarts: 16050 photos, hand-labelled. The first board is seen straight from the front, where the barrel hides the tip: good as a background for drawn darts, less so as an example of a low angle.
- Every fifth dartscribe session and the test days of DeepDarts are kept out of training (`TEST` and `load` in `gen.py`).

`dart3d.py` draws darts in 3D (needle, barrel with rings and shine, shaft, see-through flights) with shadows of one to three lamps, seen from any place, onto real boards. `gen.py` makes close-up samples and `genfull.py` whole boards, with the same blur, noise, compression and light on both pictures.

## How to go on

    export DARTS_WORK=/some/folder    # with data/, rect/, shards/, full/, nets/, bench/
    python get.py 16000 && python -I prep.py s 3 && python -I prep.py d 3
    python gen.py $DARTS_WORK/shards/tr-1.pkl 2500 1 && python train.py c1 conv 60
    python genfull.py $DARTS_WORK/full/tr-1.pkl 1500 5001 && python trainfull.py g1 60
    python mkbench.py && python bench.py $DARTS_WORK/nets/c1.pt $DARTS_WORK/nets/g1.onnx

`sim.js` plays a video to the real app code in virtual time, and `score.py` compares what came out with darts read by hand. `madeup.py` counts the darts that were put in where none had landed.

## What was tried

| What | Result | Kept |
|---|---|---|
| Close-up net (144 px, 80 mm) after the first net, plain convolutions, 22 minutes of training | 81.0% of the benchmark right in one look instead of 75.8% | yes |
| The same with attention at the lowest size | phantom darts 10.7% instead of 14.8%, within 4 mm on real pairs 77% instead of 61% | yes |
| Two more hours for it, with the empty home board and darts in walls | 89.6% with the old first net | yes |
| First net trained on with whole scenes: any board on any wall, any place of the phone | benchmark 92.2%, phantom darts 1811 -> 196 in test scenes, board points in raw photos 9% -> 85% | yes |
| Mean of the weights of two stages of training | as good as the better one of the two, or slightly better | yes |
| Mean of the weights of the old and the new first net | in between | no |
| Mirrored or shifted looks added up | no better, 4 times the work | no |
| The same without more work: each look of the ones that follow anyway is turned another way | tips more than 6 mm off: drawn 4.3% -> 3.4%, photos 8.7% -> 8.1% | yes |
| Wider close-up net (1.09 instead of 0.48 million numbers), coarser pictures, guesses farther off, as many tips just inside a dark field as just outside | benchmark 92.6% -> 93.6%, tips more than 6 mm off: photos 8.8% -> 7.1%, drawn 5.6% -> 3.9% | yes |
| Trained on (65 minutes) with pictures that show only the shadow or the flight of the new dart, its tip elsewhere (`SHADOW` in `gen.py`) | such pictures taken for a tip 44.9% -> 1.3%, marks in the wall 47.8% -> 3.2%, benchmark 93.6% -> 93.8%, dark fields 94.9% -> 95.5%, less than 3 mm from a wire 91.3% -> 91.1% | yes |
| Trained on (100 minutes) with tips behind other darts (`HIDE` in `gen.py`) and smeared pictures (`SMEAR` in `train.py`) | hidden tips within 4 mm 57% -> 68%, smeared darts seen 90% -> 97%, but false tips on sharp pictures 3.0% -> 4.7%; whole games no better on its own | only as the second net |
| Both nets have to agree | made-up tips 3.7% and 4.9% -> 2.0% on real pictures, 11 to 15% -> 4% on smeared ones; together with the new rules 5 -> 0 in whole games | yes |
| Leaning the answer towards the far end of what has changed, as most big mistakes are up the shaft | no better | no |
| Fields lined up around each dart by their colours | up to 1.2 mm at the edge of the home board | yes |
| Pictures from before laid over the one of now by the board's place, for darts in the wall | false ones 50 -> 0 in one real game | yes |

Most drawn darts of the benchmark that are still wrong are hard to see by eye, dark on dark: it is close to what it can tell. More is to be won in whole games.

## Where it stands (29 December), for going on later

- A close-up net trained further with pictures next to the turned board (from m8, 3300 rounds) was better there: 72% of the tips sure and within 4 mm, 52% with the second net in use. It was no better at trebles right at the wire, and saw more tips where there are none, so it is not in use. Training the first net the same way was stopped halfway.
- Any rule that keeps a second dart from counting has to be run on `sway` games and drawn games too: in the two real recordings no dart first shows beside another one while nothing on the board has changed, so they passed with a limit that lost a real one.
- Still open: black tips in black fields in half light, tips right at a wire or hidden behind another dart, numbers in talk that go in as darts, quiet orders, and a turn change that comes late on the slowest phones when the last dart is not seen going.
