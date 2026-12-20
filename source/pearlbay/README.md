# Pearl Bay build project, as received

Source only. Nothing on the site links here, and no app page serves these files.

## Where this came from

Received 20 Dec 2026, 19:47 EET, as `pearlbay-source-6413bd0.tar.gz` (733,372 bytes, 127 files) from
another agent's workspace, whose copy was the last one. The archive also held a `shot/` directory of
one-off browser harness scripts and the web files at its root; the harness scripts were not copied
here, and the web files are not copied here either, for the reason below.

- `gradle/` - the Gradle project: `app/build.gradle` (namespace `com.pearlbay.game`,
  versionCode 13, versionName 1.0.13, compileSdk 34), manifest, `MainActivity`, `AdManager`,
  `AdAdapter`, `PetalAdAdapter`, `UnityAdAdapter`, `AdRoute`, `AdConsent`, icons at every density,
  and a copy of the web files in `app/src/main/assets/`.
- `android/` - the older shell (`build.sh`, manifest, one `MainActivity`, icons).
- `store-copy/` - store listing text as received, not verified against the console.

`gradle/local.properties` was dropped: it held one machine's `sdk.dir`.

## This is not the tree that built the shipped build

The live Pearl Bay APK is vc17 / 1.0.16, package `com.pearlbay.game`, built from the tree in the
private repository `sherif2026/celia-games-android` under `pearlbay/` (commit 102180a). That tree's
`assets/www` files are md5-identical to the assets inside the live APK. It is package
`com.celiagames.app`, not `com.pearlbay.game`, and it has no `UNITY_ONLY` build flag.

Measured differences between this copy and that one, after normalising the package name:

- `AdManager.java`: this copy reads `BuildConfig.UNITY_ONLY` and disables Petal when it is set; the
  vc17 tree has no such flag and routes Unity then Petal on every build.
- `AdConsent.java`: this copy carries the longer comments on territorial consent and on the reject
  label; the logic is the same.
- `MainActivity.java`: this copy points `START_URL` at `assets/index.html` and registers the bridge
  under the older name as well (`AdsBridge`); the vc17 tree points at `assets/www/index.html` and
  answers a failed rewarded request from the page side.

## The web files in apps/pearlbay are newer

Kept the site's copies; nothing from this archive replaced them.

| file | this archive | `apps/pearlbay/` |
| --- | --- | --- |
| `ui.js` | 56,080 | 56,498 |
| `index.html` | 257,522 | 257,902 |
| `ads.js` | 5,438, `gameId: '0000000'` | 5,509, `gameId: '6251458'` |
| `art.js`, `audio.js`, `core.js`, `scene.js` | identical | identical |

The newer copies add the page-level `lang`/`dir` sync on the language switch and the real Unity
game id.
