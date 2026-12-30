#!/usr/bin/env bash
# Builds and signs the Android app without Android Studio. See README.md.
set -euo pipefail
cd "$(dirname "$0")"
: "${KEYSTORE:?Path to the signing key}" "${KEYSTORE_PASSWORD:?Password of the signing key}"
export KEYSTORE_PASSWORD
OUT="${1:-build/finance-business-manager.apk}"
FRAMEWORK_VERSION=14-robolectric-10818077
FRAMEWORK="build/android-all-$FRAMEWORK_VERSION.jar"

mkdir -p build
rm -rf build/gen build/classes build/*.apk build/classes.dex
mkdir -p build/gen build/classes
if [ ! -f "$FRAMEWORK" ]; then
  base="https://repo.maven.apache.org/maven2/org/robolectric/android-all/$FRAMEWORK_VERSION/android-all-$FRAMEWORK_VERSION.jar"
  curl -fsSL "$base" -o "$FRAMEWORK.part"
  echo "$(curl -fsSL "$base.sha1")  $FRAMEWORK.part" | sha1sum -c --quiet
  mv "$FRAMEWORK.part" "$FRAMEWORK"
fi

aapt package -f -m -J build/gen -M AndroidManifest.xml -S res -I "$FRAMEWORK" -F build/unsigned.apk
javac -nowarn -Xlint:-options --release 8 -encoding UTF-8 -classpath "$FRAMEWORK" -d build/classes $(find src build/gen -name '*.java')
dalvik-exchange --dex --min-sdk-version=26 --output=build/classes.dex build/classes
(cd build && aapt add unsigned.apk classes.dex >/dev/null)
zipalign -f 4 build/unsigned.apk build/aligned.apk
mkdir -p "$(dirname "$OUT")"
apksigner sign --ks "$KEYSTORE" --ks-pass env:KEYSTORE_PASSWORD --out "$OUT" build/aligned.apk
apksigner verify --print-certs "$OUT"
