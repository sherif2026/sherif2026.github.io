#!/bin/bash
set -e
export JAVA_HOME=/tmp/jdk
PATH=/tmp/jdk/bin:$PATH
SDK=/tmp/sdk/sdk
BT=$SDK/android-14
PLAT=$SDK/android-34-ext12/android.jar
HERE=$(cd "$(dirname "$0")" && pwd)
OUT=$HERE/build
rm -rf "$OUT"; mkdir -p "$OUT/gen" "$OUT/classes" "$OUT/dex" "$OUT/assets"

# 1. game assets
cp "$HERE"/../index.html "$HERE"/../art.js "$HERE"/../core.js "$HERE"/../scene.js "$HERE"/../ui.js "$HERE"/../ads.js "$HERE"/../audio.js "$OUT/assets/"

# 2. resources
"$BT/aapt2" compile --dir "$HERE/res" -o "$OUT/res.zip"
"$BT/aapt2" link -o "$OUT/base.apk" -I "$PLAT" --manifest "$HERE/AndroidManifest.xml" \
  -R "$OUT/res.zip" --java "$OUT/gen" --min-sdk-version 21 --target-sdk-version 34 --auto-add-overlay

# 3. java
javac -source 8 -target 8 -nowarn -classpath "$PLAT" -d "$OUT/classes" \
  $(find "$HERE/src" "$OUT/gen" -name '*.java') 2>&1 | grep -v 'bootstrap class path' || true

# 4. dex
"$BT/d8" --lib "$PLAT" --min-api 21 --output "$OUT/dex" $(find "$OUT/classes" -name '*.class')

# 5. package
cd "$OUT"
cp base.apk unsigned.apk
zip -q -j unsigned.apk dex/classes.dex
zip -q -r unsigned.apk assets
"$BT/zipalign" -f 4 unsigned.apk aligned.apk
echo "built $OUT/aligned.apk"
ls -la aligned.apk
