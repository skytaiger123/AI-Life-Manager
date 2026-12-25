#!/usr/bin/env bash
set -euo pipefail
# Usage: build-offline-linux.sh <android.jar> <SDK build-tools dir> <personal keystore> <output.apk>
# User-generated signing key stays private; no password in archive. This uses official tools only.
JAR="$(realpath "$1")"; TOOLS="$(realpath "$2")"; KEY="$(realpath "$3")"; OUT="$(realpath -m "$4")"
DIR="$(cd "$(dirname "$0")" && pwd)"; ROOT="$(cd "$DIR/../.." && pwd)"
TMP="$(mktemp -d)"; trap 'rm -rf "$TMP"' EXIT
mkdir -p "$TMP/classes" "$TMP/dex" "$(dirname "$OUT")"
mapfile -t SRC < <(find "$DIR/app/src/main/java" -name '*.java' | sort)
java -m jdk.compiler/com.sun.tools.javac.Main -source 17 -target 17 -encoding UTF-8 -cp "$JAR" -d "$TMP/classes" "${SRC[@]}"
mapfile -t CLS < <(find "$TMP/classes" -name '*.class' | sort)
"$TOOLS/d8" --lib "$JAR" --min-api 26 --output "$TMP/dex" "${CLS[@]}"
"$TOOLS/aapt2" link -I "$JAR" --manifest "$DIR/app/src/main/AndroidManifest.xml" -A "$ROOT/dist" -o "$TMP/unsigned.apk"
(cd "$TMP/dex" && zip -q "$TMP/unsigned.apk" classes*.dex)
"$TOOLS/zipalign" -p -f 4 "$TMP/unsigned.apk" "$TMP/aligned.apk"
SIGN_ARGS=(); if [ -n "${ALM_KEY_PASS:-}" ]; then SIGN_ARGS+=(--ks-pass env:ALM_KEY_PASS); fi
"$TOOLS/apksigner" sign --ks "$KEY" --ks-key-alias alm "${SIGN_ARGS[@]}" --out "$OUT" "$TMP/aligned.apk"
"$TOOLS/apksigner" verify --verbose --print-certs "$OUT"
"$TOOLS/zipalign" -c -v 4 "$OUT"
