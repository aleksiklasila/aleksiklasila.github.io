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

`sim.js` plays a video to the real app code in virtual time, and `score.py` compares what came out with darts read by hand.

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
| Fields lined up around each dart by their colours | up to 1.2 mm at the edge of the home board | yes |
| Pictures from before laid over the one of now by the board's place, for darts in the wall | false ones 50 -> 0 in one real game | yes |

Next: a wider close-up net (it takes 6 ms, the first one 16), coarser pictures and guesses farther from the tip in training. The answer still depends a little on where the close-up is centred.
