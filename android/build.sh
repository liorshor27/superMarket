#!/usr/bin/env bash
# Builds dist/supermarket.apk from docs/ and android/.
# Needs (Ubuntu): apt-get install aapt apksigner zipalign dalvik-exchange libandroid-23-java default-jdk
# Signing key: android/release.jks, password in KEYSTORE_PASS. Never commit it.
# An update installs over the existing app only when signed with the same key.
set -euo pipefail
cd "$(dirname "$0")"
: "${KEYSTORE_PASS:?set KEYSTORE_PASS to the password of android/release.jks}"
export KEYSTORE_PASS
JAR=${ANDROID_JAR:-/usr/lib/android-sdk/platforms/android-23/android.jar}
OUT=$(mktemp -d); trap 'rm -rf "$OUT"' EXIT
mkdir -p "$OUT/classes" ../dist

javac -nowarn -source 8 -target 8 -bootclasspath "$JAR" -d "$OUT/classes" src/MainActivity.java
dalvik-exchange --dex --min-sdk-version=24 --output="$OUT/classes.dex" "$OUT/classes"
# resources.arsc must stay uncompressed for targetSdk 30+
aapt package -f -M AndroidManifest.xml -S res -A ../docs -I "$JAR" -0 arsc -F "$OUT/app.apk"
(cd "$OUT" && aapt add app.apk classes.dex >/dev/null)
zipalign -f 4 "$OUT/app.apk" "$OUT/aligned.apk"
apksigner sign --ks release.jks --ks-pass env:KEYSTORE_PASS --out ../dist/supermarket.apk "$OUT/aligned.apk"
rm -f ../dist/*.idsig
apksigner verify --verbose ../dist/supermarket.apk | grep -E '^Verifie'
