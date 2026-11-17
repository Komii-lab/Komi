#!/usr/bin/env bash
# Compila los APK de Komi Staff, los firma (release) y los publica en public/downloads/.
#
#   npm run apk:build
#
# Requisitos: JDK 17/21 y Android SDK (build-tools + platform 34).
# La firma del release se toma de android/keystore.properties (NO se sube al repo).
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
OUT="$ROOT/public/downloads"
BUILD_TOOLS="${ANDROID_BUILD_TOOLS:-$HOME/Android/Sdk/build-tools/34.0.0}"

# --- JDK (se prefiere el más nuevo de ~/jdks, porque el proyecto compila con Java 21) ---
for dir in $(ls -d "$HOME"/jdks/*/ 2>/dev/null | sort -Vr); do
  if [ -x "$dir/bin/java" ]; then
    export JAVA_HOME="${dir%/}"
    export PATH="$JAVA_HOME/bin:$PATH"
    break
  fi
done

if ! command -v java >/dev/null 2>&1; then
  echo "✖ No se encontró Java. Instala un JDK 21 y exporta JAVA_HOME." >&2
  exit 1
fi
export ANDROID_HOME="${ANDROID_HOME:-$HOME/Android/Sdk}"

# --- Firma del release ---
if [ -f "$ROOT/android/keystore.properties" ]; then
  echo "▸ Firmando release con android/keystore.properties"
else
  echo "⚠  Falta android/keystore.properties: el release saldrá SIN FIRMAR"
  echo "   y el panel ocultará su botón de descarga (Android no instala APK sin firma)."
fi

# --- Exportar assets web de mobile si existe ---
if [ -d "$ROOT/mobile" ]; then
  echo "▸ Sincronizando assets web desde mobile/…"
  (cd "$ROOT/mobile" && npx expo export --platform web >/dev/null 2>&1)
  mkdir -p "$ROOT/android/app/src/main/assets/public"
  rm -rf "$ROOT/android/app/src/main/assets/public"/*
  cp -r "$ROOT/mobile/dist"/* "$ROOT/android/app/src/main/assets/public/"
fi

# --- Compilar ---
VERSION="$(grep -m1 "versionName" "$ROOT/android/app/build.gradle" | tr -d "'\"" | awk '{print $2}')"
BUILD="$(grep -m1 "versionCode" "$ROOT/android/app/build.gradle" | awk '{print $2}')"
echo "▸ Compilando Komi Staff v$VERSION (Build $BUILD)…"
(cd "$ROOT/android" && ./gradlew assembleRelease assembleDebug --console=plain -q)

RELEASE_APK="$ROOT/android/app/build/outputs/apk/release/app-release.apk"
DEBUG_APK="$ROOT/android/app/build/outputs/apk/debug/app-debug.apk"

# --- Publicar ---
mkdir -p "$OUT"
cp "$RELEASE_APK" "$OUT/komi-staff-release.apk"
cp "$DEBUG_APK" "$OUT/komi-staff-debug.apk"
if [ -f "$ROOT/android/keystore.properties" ]; then
  cp "$RELEASE_APK" "$OUT/komi-staff.apk"
else
  cp "$DEBUG_APK" "$OUT/komi-staff.apk"
fi

# --- Verificar que Android podrá instalarlos ---
"$BUILD_TOOLS/apksigner" verify "$OUT/komi-staff-release.apk" \
  && echo "✔ release firmado y verificable (instalable)"
"$BUILD_TOOLS/apksigner" verify "$OUT/komi-staff-debug.apk" \
  && echo "✔ debug firmado y verificable (instalable)"

{ "$BUILD_TOOLS/aapt" dump badging "$OUT/komi-staff-release.apk" || true; } | head -1
sha256sum "$OUT"/*.apk
