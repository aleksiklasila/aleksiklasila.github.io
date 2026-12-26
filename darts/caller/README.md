# The caller's own voice

Used where the device has no Finnish voice of its own. `caller.mp3` holds the numbers and words that the caller needs, one after another; `caller.json` tells where each one starts and how long it is, in seconds. `../caller.js` puts them together.

Made with [Piper](https://github.com/OHF-Voice/piper1-gpl) and its Finnish voice [harri (medium)](https://huggingface.co/rhasspy/piper-voices/tree/main/fi/fi_FI/harri/medium), whose recordings are CC0.

"Mökki" (5, 20 and 1) was added last, at the end of `caller.mp3`, with the Finnish voice "harri" of [Piper](https://github.com/rhasspy/piper). Some of the clips are of phrases that the app no longer says.
