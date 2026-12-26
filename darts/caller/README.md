# The caller's own voice

Used where the device has no Finnish voice of its own. `caller.mp3` holds the numbers and words that the caller needs, one after another; `caller.json` tells where each one starts and how long it is, in seconds. `../caller.js` puts them together.

Made with [Piper](https://github.com/OHF-Voice/piper1-gpl) and its Finnish voice [harri (medium)](https://huggingface.co/rhasspy/piper-voices/tree/main/fi/fi_FI/harri/medium), whose recordings are CC0.

The voice says a short word badly when it is alone, so each was said at the end of a sentence ("no niin, yksi") and cut out where the network itself says that it begins. The clearest of up to twelve takes was chosen with the speech network of this app (`../speech`): it now hears 241 of the 243 clips right, letter by letter. Of the 276 before it heard 253 right, and the short ones were the worst.

## Names

Names are not in the recording. `names.js` makes them on the device with the same voice, once for each name while the game is open: `names.onnx` is the network of the voice with its weights in 8 bits (17 MB instead of 63), downloaded the first time a name is needed and kept. `sounds.js` turns the letters into the sounds the network knows. On 317 Finnish names it agrees with espeak-ng, which the voice was trained with, on 309; most of the others are foreign names that it says otherwise on purpose. A name is said alone, without "pelaaja"; until it is ready, it is "pelaaja 1".
