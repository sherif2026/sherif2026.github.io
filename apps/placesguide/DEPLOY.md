# placesguide deploy notes

The app ships as a split pair. `index.html` carries the whole app (MapLibre, the UI and the
logic inlined) and fetches `places.json` at runtime, so the first paint does not wait on 26 MB.

Files that must travel together:

| file | bytes | md5 |
| --- | --- | --- |
| index.html | 1,671,643 | 633046114e5916ad90353f1f7aea5e0b |
| places.json | 25,949,031 | 93b485990c20a57c1ac726b5b009ce91 |
| rtl.js | 426,809 | 3773375adc58a43e87d84274392b14f1 |
| manifest.json | 490 | e8e25a7f72ee28471cf3f997538ce92c |
| icon-192.png | 28,247 | 0ec2a4ebfbf017624ce6b9e38bcc866a |
| icon-512.png | 118,956 | 1f2e01a2de82abccb6a2d33fb9695c5d |
| icon-512-maskable.png | 104,426 | edeeb30ad5a48a752b86038e0a6194d8 |

`places.json` is generated, not hand-edited: it is the `var PDATA=` block lifted out of the
pre-split 27,617,297 byte `index.html` (md5 0f25a91e11b27f9443ba3e11d2417851) by
`build_split.py`. Regenerating it from that file reproduces the hash above exactly, which is how
the blob is verified before it goes up.

`places.json` returning 404 is a broken deploy, not the app degrading: the app shows its failure
state with a retry, but the file has to be there.

## Two things that look like dead code and are not

**1. `rtlReady()` must resolve before `initMap()` runs.**
MapLibre only accepts `setRTLTextPlugin` before the map is created. `startApp()` therefore awaits
`rtlReady()` and only then calls `initMap()`, and `initMap()` no longer sets the plugin itself.
Moving the call back into `initMap()`, or letting the map be created first, does not throw: it
silently leaves every Arabic label unshaped.

**2. `refreshLabels()` fires at 1400 ms and 3500 ms on purpose.**
It toggles the symbol layers off and back on, which forces a label re-layout. On a slow
connection the bidi plugin reaches the map workers after the first labels have already been
placed, and those labels keep Latin country names until something forces them to be laid out
again. The two timers cover the slow case from both ends. Deleting them brings back Latin country
names on slow connections, and only there, which is why it is easy to "clean up" and never see it
on a fast link.
