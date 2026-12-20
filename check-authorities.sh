#!/bin/sh
# Every live APK must only claim content provider authorities inside its own package, and no two
# APKs may claim the same authority: a provider authority is unique per device, so a duplicate
# makes the second app fail to install with INSTALL_FAILED_CONFLICTING_PROVIDER.
# This is what mashroui vc10 shipped: blockpuzzle's authority in a different app.
# Run after every deploy that adds or replaces an APK. Any MISMATCH or DUPLICATE line means stop.
cd "$(dirname "$0")" || exit 1
AAPT2="${AAPT2:-/tmp/tc/sdk/build-tools/35.0.0/aapt2}"
[ -x "$AAPT2" ] || { echo "aapt2 not found at $AAPT2 (set AAPT2=...)"; exit 2; }
bad=0
all=$(mktemp)
for apk in apps/*/*.apk; do
  [ -f "$apk" ] || continue
  pkg=$("$AAPT2" dump badging "$apk" 2>/dev/null | head -1 | sed "s/package: name='\([^']*\)'.*/\1/")
  [ -n "$pkg" ] || { echo "NO PACKAGE $apk"; bad=1; continue; }
  for au in $("$AAPT2" dump xmltree --file AndroidManifest.xml "$apk" 2>/dev/null \
              | grep -o 'authorities([^)]*)="[^"]*"' | sed 's/.*="\([^"]*\)"/\1/'); do
    echo "$au $apk $pkg" >> "$all"
    case "$au" in
      "$pkg".*) ;;
      *) echo "MISMATCH $apk ($pkg) claims $au"; bad=1 ;;
    esac
  done
done
for au in $(cut -d' ' -f1 "$all" | sort | uniq -d); do
  echo "DUPLICATE $au: $(grep "^$au " "$all" | awk '{print $2}' | tr '\n' ' ')"
  bad=1
done
n=$(wc -l < "$all" | tr -d ' ')
a=$(ls apps/*/*.apk 2>/dev/null | wc -l | tr -d ' ')
rm -f "$all"
echo "checked $a live APKs, $n provider authorities; problems: $bad"
[ "$bad" = 0 ] || exit 1
