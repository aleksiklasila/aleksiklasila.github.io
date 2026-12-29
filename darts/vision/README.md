# Dart detection

`darts.onnx` finds the board and the dart tips in a photo. `../vision-worker.js` runs it in the browser, so pictures never leave the device.

The network gets two pictures of the board, seen straight from the front: now, and before the last dart. It then marks only the new dart. Without a picture from before (all zeros) it marks every dart.

- In hand: `../vision.js` adds up looks from a moving phone. A tip stays on the same spot of the board, a flight does not. Three sure darts fill in the round at once.
- On a stand, or in a hand that stays about where it is: `../stand.js` watches for movement and scores each dart when it has landed. Pulling the darts out ends the turn.

To compare with the picture before, the new one is laid exactly on it (`settle` in the worker), and the board is followed as the phone slides. A phone that sways has moved on since the board was found, so the place is taken anew from the first picture. When the picture still lies exactly on the one before but the board is read elsewhere, the place was wrong and is put right. The board that the network finds is then laid on its own borders between light, dark and coloured fields (`snap`).

`close.onnx` has the last word on where a new dart is. It gets 80 mm of the board, twice as large as the first net sees it: before and now. It marks how likely the tip is in each of 72 x 72 places, or that there is none. The first net often takes the end of the barrel, on a white field, for the tip on the black one beside it. The second one was trained for just that.

`close2.onnx` is the same kind of net, trained on with hidden tips and smeared pictures. The two take turns, so that it costs no more time. A new dart counts only when both have seen it in the same place (`agreed`): they seldom imagine the same thing. Until the second one has been loaded, the first one does all.

- It looks where the first net sees a tip. If there is none, it looks at both ends and the middle of what has changed (`ends`).
- Several looks at the same dart are added up (`addLook`, `verdict`), the later ones count more. Each shows the net the picture turned or mirrored another way (`TURNS`), so that they do not all share one mistake. A dart counts from the second look on, or from the third when it is between two fields. A few more follow while it is already in the game, and it is moved quietly when another field is clearly more likely. What a player has tapped or said is not moved.
- Around each dart the fields are lined up with their colours in the picture (`offAt`). That is up to 1.2 mm at the edge of the home board.
- A dart is gone only when the close-up next to the empty board does not see it either. In a group the close-up shares out what it sees between the darts, so what belongs to the others is left out first (`stillAt`). For it to be still there, the picture must also clearly differ from the empty board around it.
- The picture of the empty board is kept until the next empty one, also when the board is lost from sight and found again. What has landed meanwhile is then still a new dart. A new dart must also differ from the empty board where the picture before it did: an arm, a shadow or a dart that was pulled out does not count (`bareAt`). Where nothing was before, a dark tip on a dark field may differ from neither. A sure one is not thrown away for this when the close-up sees it next to the empty board too.
- Whether there is a tip and where it is are added up apart, so that a small shake between looks does not speak against a dart.
- A faint spot that comes in the same look as a clear dart is that one's flight (`flight`). One that the first net has never seen needs clearer looks.
- Two spots that come in the same look, with nothing but changes from one to the other, are one dart (`joined`): where its barrel begins can look like a tip too.
- When more than 6% of the picture has changed, somebody has just been in front and it is still blurred. A faint spot then waits for calmer looks. While the board looks empty again nothing is new: the darts are being pulled out.
- A dart just outside the double ring scores nothing, but it is what has changed. A faint spot on the board in the same moment is its shadow.
- When a new dart lands, the ones before it are looked for next to the empty board (`here`). If one of them is still in, nobody has pulled any out, and the turn is not over.
- A dark dart on a dark field changes the picture only a little, but in many places. That counts as a change too (`MANY`).
- When the later looks move a dart, the app remembers where it was first taken to be (`past`), so that the first place does not become a second dart.
- After each new dart, and now and then, the picture is also compared with the empty board: one that landed before the one before it was made sure of is in the picture from before, and shows only there. The tips that are known already are left out (`leaveOut`).
- In the middle of a round the board is looked at about once a second, also when nothing seems to have moved: a dark dart on a dark field hardly shows in the small picture that `../stand.js` watches.
- A dart that missed can hang in front of the board and be taken for a part of the empty one. When the board looks like an earlier empty one again, that one is taken back.
- There is no fourth dart until the board has been empty. One that was hidden by another and shows again is the same one.
- When the camera makes the whole picture brighter or darker, as phones do when somebody walks past, it looks as if all had changed. Then, and only then, the new picture is brought to the light of the empty board (`lighting`, `relight`).
- In a dim room the pictures are made brighter before the networks see them (`dimmed`): each value by the same factor, until the white fields are as bright as usual. Very dark ones are also compared in larger blocks, as they are grainy.
- What has changed and is still not understood after some looks becomes a part of the picture that is compared with. What has come only in the last look does not (`prior`): it may be the next dart.
- Spots that both nets are sure of come before those that only the close-up sees: the barrel of a dart can look just as good to it.
- A dart must change the picture. Where next to nothing has changed since the empty board, a spot is not a dart, however sure the nets are (`nothing`).
- A second dart right beside one that is already in is looked for on its own (`beside`), and a spot that jumps to another field between two looks waits (`jump`).
- When three darts have been thrown, a clear new one lands and none of the old ones is seen any more, they have been pulled out and the next player is throwing. In poor light one of the old ones can flicker between there and gone for long.
- Whether the darts are gone is compared with the empty board in the same light (`asEmpty`). An old one that the close-up has not seen for a while is let go.
- Taken while somebody stood in front, the board looks like nothing that comes after. As soon as three looks are alike, it is taken anew (`stand.still`).
- Near the double ring the wires shine now this way, now that, and look like a faint dart. There more has to have changed right around the spot (`wires`), also in the first look after the board was found again (`asBefore`).
- A faint spot beside a dart that is in, which came up while nothing was new, is that dart's flight (`ghost`).
- A dark tip in a black field looks like the empty board. So each dart remembers what it changed itself as it went in (`marksOf`), and it is gone only when those cells look like the board without it (`stillThere`). In the same way a new spot is thrown out as "pulled out" only when what has changed there looks like the empty board (`bareAt`).
- One that lands while another is still being made sure of is compared with the picture from before both (`from`).
- A dart right at a wire, less than 70% sure when all looks are done, shows the field next to it in its corner, a tap away.
- A dart that has just landed is seen first here, then a centimetre further on. Whatever shows within 37 mm of it in its first second is that dart, and the picture that is compared with is taken only after that (`NEXT`, `shaking`). When nothing new has changed and a dart's own tip is not seen where it was put, but one close by is, the dart is moved there (`moved`).
- The board looks the same turned by two fields. So the picture itself, turned, can stand in for one without the dart (`byItself`). It shows a dart that is really there even when the look next to the empty board is in doubt, as with a black tip in a black field. It is asked when a spot is still unclear after three looks, when a dart may have been pulled out, and for the darts that were in when the camera started: there is no picture from before those. Of the possible turns it takes those that bring no other dart near the place. It proves a dart, but places it a little less exactly.
- The camera may be started with darts in the board that it does not see. When those are pulled out that is a change too. So a faint spot must have changed something since the first quiet picture after the round (`after`).
- The very first look has nothing to compare with and sees some of the darts only faintly. Those are looked at again next to the turned board, in up to three quiet pictures, and go in when two of them agree (`faint`).
- A change that only brings back how it looked in one of the last pictures, or on an earlier empty board, is no new dart (`asEarlier`): a dart was pulled out that nobody had seen, or one was just flying by as the picture was taken that is compared with.
- Three darts are in and a clear new one lands: nobody has four. When the others are still there, the new one takes the place of one beside the board, a shadow or a mark on the wall.
- When all others are gone within two seconds after a dart has landed, they had been pulled out before, and it is the first dart of the next player (`take` in `../stand.js`).
- Nothing beside the board is counted while darts are being pulled out.
- Somebody steps in front while a dart is still being made sure of: two calm looks that agree, over 97% sure, have to do then (`covered`). By the time the board is seen again it has been pulled out.
- A spot within a barrel's length of a dart that is in, seen while nothing on the board has changed, needs proof from the turned board (`ghost`). It is where the barrel begins, and it does not keep a new dart waiting. Only below 0.65 in its first look: the false ones showed 0.57 at most, and a real dart 18 mm from another one 0.74, which the first version of this rule (0.8) lost.
- Started with darts in, there is no picture of the empty board. When the turned board shows neither the new dart nor any of the old ones, they have been pulled out, and what looks new is what they left behind.
- The round is full, but one of the three was only a number that the microphone picked up in talk, and nothing like it was seen: a dart that is clearly seen takes its place (`word` in `../stand.js`). What a player says on purpose stays.
- Later looks may now also move a dart that was in as the camera was started (`looks`). They were not counted for those before, so such a dart stayed in the field of the first look.
- While it lands a dart may be seen in two places. When one of them is soon gone, it was never there (`twin` in `../stand.js`). A place that the looks at a dart have already spoken for is not a second dart (`mayBe`).
- When two darts are close, the later looks at the first one leave out what is nearer to the second (`ownHalf`).

With several phones in a shared game (`../online.js`) the host multiplies what each camera makes likely for a dart (`rank` in `../likely.js`) and takes the best field. What a player has tapped or said is not changed.

The first layer is split into two halves of three channels, because ONNX Runtime's WebGPU gave wrong results for one with six. The worker compares the graphics chip to the processor before using it.

`numbers.onnx` reads the numbers around the board, so that a tilted phone does not take the board for a turned one. It was trained on dartscribe photos and drawn number rings, and is shared under CC BY-SA 4.0 too. On 154 bullseyebot photos, kept out of its training, it picked the right turn on 153.

The networks were trained from scratch on drawn boards and these photos:

- [dartscribe](https://huggingface.co/datasets/geforcefan/dartscribe) by Ercan Akyürek, CC BY-SA 4.0
- [bullseyebot](https://huggingface.co/datasets/newt0nDE/bullseyebot) by newt0nDE, CC BY 4.0
- [DeepDarts](https://ieee-dataport.org/open-access/deepdarts-dataset) by McNally et al., CC BY 4.0 (both boards, through the mirror [Dartboard-Detection-Dataset](https://huggingface.co/datasets/bhabha-kapil/Dartboard-Detection-Dataset))
- 31 photos of a home board, and 3 of the 6 photos of the round below
- the empty home board and its wall, from two videos: no dart of theirs was used
- darts drawn in 3D onto photos of boards, more than half of the samples (`train/`)

`darts.onnx` and `close.onnx` are shared under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/).

## Accuracy on pictures kept out of training

One look at one new dart, 347 pairs of pictures (half of them photos, half darts drawn onto photos of boards, many from low down):

| Darts | One net (25 December) | Both nets now |
|---|---|---|
| all | 75.8% | 92.2% |
| on a dark field | 73.9% | 94.9% |
| on a dark field, less than 4 mm from a wire | 70.3% | 91.2% |
| less than 3 mm from a wire | 67.2% | 89.1% |

The close-up net was then made wider and trained on. On a larger set of 994 pairs one look went from 92.6% to 93.6% right, on dark fields from 94.3% to 94.9%.

It still took the shadow or the flight of a new dart for its tip in 45% of the pictures that show nothing else of the dart. After more training with such pictures it does so in 1.3%, and one look is 93.8% right, on dark fields 95.5%.

Whole games through the app, phone on a stand. A dart is right when it is among the three that stand when the round ends:

| Games | Darts right, before | Darts right, now | Rounds with nothing to put right, before | now |
|---|---|---|---|---|
| drawn, 6 games from low down at boards never seen before, also misses | 68 of 99 | 90 of 99 | 14 of 33 | 27 of 33 |
| two real videos of the home board, and the same made darker, narrower and tilted | 222 of 244 | 233 of 244 | 70 of 84 | 73 of 84 |

After that the rules around the nets were worked on, again on the same games for both:

| Games | Darts right, the version above | Darts right, now | Rounds with nothing to put right, above | now |
|---|---|---|---|---|
| drawn, 12 games | 186 of 207 | 198 of 207 | 54 of 69 | 60 of 69 |
| 4 of them, filmed by a phone that sways | 64 of 72 | 69 of 72 | 17 of 24 | 21 of 24 |
| the two real videos, each on three phones of different speed | 179 of 183 | 182 of 183 | 59 of 63 | 62 of 63 |

Twelve more drawn games were kept apart at first. The rule about dark tips on dark fields raised them from 201 to 205 of 216 darts and from 57 to 61 of 72 rounds. The mistakes in them were then used too, to find the next rules. With those and the net that knows shadows it is 210 of 216 darts and 66 of 72 rounds.

Then twelve games were made that nothing had been tried on. In those 211 of 216 darts and 67 of 72 rounds were right, with the version before 209 and 65. Two of the mistakes were faults in the rules. With them put right it is 212 and 68.

A dart that the app makes up is worse than one it misses, so these were then counted apart, and the second net and the rules about calm pictures, pulled darts and one dart seen as two were made against them. The two real videos were also started at eight different moments with phones of eight speeds:

| Games | Made-up darts, the version above | now | Darts right, above | now | Rounds with nothing to put right, above | now |
|---|---|---|---|---|---|---|
| real, 16 runs | 2 | 0 | 479 of 488 | 484 of 488 | 161 of 168 | 166 of 168 |
| real, at four other speeds | 0 | 0 | 243 of 244 | 242 of 244 | 83 of 84 | 82 of 84 |
| 4 filmed by a phone that sways | 0 | 0 | 69 of 72 | 70 of 72 | 21 of 24 | 22 of 24 |
| drawn, all 36 | 3 | 0 | 620 of 639 | 621 of 639 | 194 of 213 | 195 of 213 |

After that: more light by multiplying, one dart not seen as two, and the board turned by two fields as its own picture from before.

| Games | Darts right, the version before | now | Made-up darts, before | now |
|---|---|---|---|---|
| real, 16 runs | 487 of 488 | 488 of 488 | 0 | 0 |
| the same in half the light, 8 runs | 238 of 244 | 239 of 244 | 2 | 0 |
| the same in 20 and 35% of the light, 4 runs | 107 of 122 | 120 of 122 | 0 | 0 |
| real, started at 24 random moments | 76 of 88 | 80 of 88 | 1 | 1 |
| drawn games 25 to 36 | 213 of 216 | 213 of 216 | 0 | 0 |

In 58 starts in the middle of a round 3 darts were put in a wrong field, 11 with a version made in between. The one made up after the start is a miss that nobody threw.

Then the mistakes in altered copies of the two recordings were gone through (a flickering lamp, very dark, warm light, out of focus, smaller, slowly tilting), and in copies with the inside of the board turned by some fields (`spin.py`), so that the real darts stand in fields where they never landed:

| Games | Darts right, the version before | now | Made-up darts, before | now |
|---|---|---|---|---|
| 12 altered copies | 347 of 366 | 359 of 366 | 6 | 0 |
| real, 16 runs | 488 of 488 | 488 of 488 | 0 | 0 |
| the inside of the board turned by three or four fields, 8 runs | 234 of 244 | 241 of 244 | 2 | 0 |
| half the light, 8 runs | 239 of 244 | 240 of 244 | 0 | 0 |
| 20 and 35% of the light, 4 runs | 120 of 122 | 120 of 122 | 0 | 0 |
| started at 24 random moments | 80 of 88 | 80 of 88 | 1 | 1 |
| drawn games 25 to 36 | 213 of 216 | 214 of 216 | 0 | 0 |
| drawn games 13 to 24 | 209 of 216 | 209 of 216 | 0 | 0 |

Started in the middle of a round, 58 times: 1 dart in a wrong field, 3 before. Also run with this version: darker, tilted and squeezed copies 179 of 183, four other phone speeds 241 of 244, a swaying phone 70 of 72, drawn games 1 to 12 197 of 207. The version before was not run on all of those; an older one had 178, 243, 70 and 199. The darts that are wrong now and were right in that older one are just as wrong in the version before.

The turned boards were new to the rules at first: 239 of 244 then, before the dart that was counted twice was put right. With the slowest phone (240 ms for a net) one turn change came five seconds late, as before.

Three real darts of the drawn games are still put more than 12 mm from their tip, which is behind another dart.

Most darts that are still wrong are 1.5 mm or closer to a wire, or their tip is behind another dart.

The two videos were used while the rules were made, so other rooms may do worse. What was thrown in them was read by eye and from what the players call. No real phone has been tried with the new nets.

`ort*` files are [ONNX Runtime Web](https://github.com/microsoft/onnxruntime) 1.31.1, MIT licence, Copyright (c) Microsoft Corporation.
