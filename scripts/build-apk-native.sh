#!/usr/bin/env bash
# Compila los APK nativos de Komi Staff (android-native/), los verifica y los publica en public/downloads/.
#
# Requisitos: JDK 17/21 y Android SDK (build-tools + platform 34).
# La firma del release se toma de android-native/keystore.properties o android/keystore.properties (NO se sube al repo).
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
NATIVE_DIR="$ROOT/android-native"
OUT="$ROOT/public/downloads"

if [ -n "${ANDROID_BUILD_TOOLS:-}" ]; then
  BUILD_TOOLS="$ANDROID_BUILD_TOOLS"
elif [ -d "$HOME/Android/Sdk/build-tools/34.0.0" ]; then
  BUILD_TOOLS="$HOME/Android/Sdk/build-tools/34.0.0"
else
  BUILD_TOOLS="$(ls -d "$HOME"/Android/Sdk/build-tools/*/ 2>/dev/null | sort -Vr | head -n1 | sed 's:/$::' || true)"
fi

# --- JDK (se prefiere el más nuevo de ~/jdks, porque el proyecto compila con Java 17/21) ---
for dir in $(ls -d "$HOME"/jdks/*/ 2>/dev/null | sort -Vr); do
  if [ -x "$dir/bin/java" ]; then
    export JAVA_HOME="${dir%/}"
    export PATH="$JAVA_HOME/bin:$PATH"
    break
  fi
done

if ! command -v java >/dev/null 2>&1; then
  echo "✖ No se encontró Java. Instala un JDK 17/21 y exporta JAVA_HOME." >&2
  exit 1
fi
export ANDROID_HOME="${ANDROID_HOME:-$HOME/Android/Sdk}"

if [ ! -d "$NATIVE_DIR" ]; then
  echo "✖ No se encontró el directorio android-native/." >&2
  exit 1
fi

# --- Firma del release ---
HAS_KEYSTORE=0
if [ -f "$ROOT/android/keystore.properties" ] || [ -f "$NATIVE_DIR/keystore.properties" ]; then
  HAS_KEYSTORE=1
  if [ -f "$NATIVE_DIR/keystore.properties" ]; then
    echo "▸ Firmando release con android-native/keystore.properties"
  else
    echo "▸ Firmando release con android/keystore.properties"
  fi
else
  echo "⚠  Falta android/keystore.properties: el release saldrá SIN FIRMAR"
  echo "   y el panel ocultará su botón de descarga (Android no instala APK sin firma)."
fi

# --- Compilar ---
GRADLE_FILE="$NATIVE_DIR/app/build.gradle.kts"
[ -f "$GRADLE_FILE" ] || GRADLE_FILE="$NATIVE_DIR/app/build.gradle"
VERSION=""
BUILD=""
if [ -f "$GRADLE_FILE" ]; then
  VERSION="$(grep -m1 "versionName" "$GRADLE_FILE" | sed -E 's/.*versionName[[:space:]=]+["'\'']?([^"'\'' ]+)["'\'']?.*/\1/' || true)"
  BUILD="$(grep -m1 "versionCode" "$GRADLE_FILE" | sed -E 's/.*versionCode[[:space:]=]+([0-9]+).*/\1/' || true)"
fi
echo "▸ Compilando Komi Staff Native${VERSION:+ v$VERSION}${BUILD:+ (Build $BUILD)}…"
(cd "$NATIVE_DIR" && ./gradlew assembleRelease assembleDebug --console=plain -q)

BUILD_CONFIG_FILE="$NATIVE_DIR/app/build/generated/source/buildConfig/release/app/komi/staff/BuildConfig.java"
if [ -f "$BUILD_CONFIG_FILE" ]; then
  COMPILED_URL="$(grep -m1 'API_BASE_URL' "$BUILD_CONFIG_FILE" | sed -E 's/.*= *"([^"]+)".*/\1/' || true)"
  echo "▸ BuildConfig.API_BASE_URL = ${COMPILED_URL:-desconocido}"
  if [ "${ALLOW_LEGACY_KOMI_COM:-0}" != "1" ] && [[ "${COMPILED_URL:-}" == *"komi-com.vercel.app"* ]]; then
    echo "✖ ERROR: El APK se compiló con el dominio deshabilitado komi-com.vercel.app ($COMPILED_URL)." >&2
    exit 1
  fi
fi

RELEASE_APK="$NATIVE_DIR/app/build/outputs/apk/release/app-release.apk"
if [ ! -f "$RELEASE_APK" ]; then
  UNSIGNED_APK="$NATIVE_DIR/app/build/outputs/apk/release/app-release-unsigned.apk"
  if [ -f "$UNSIGNED_APK" ]; then
    RELEASE_APK="$UNSIGNED_APK"
  else
    echo "✖ No se encontró APK release en $NATIVE_DIR/app/build/outputs/apk/release/" >&2
    exit 1
  fi
fi

DEBUG_APK="$NATIVE_DIR/app/build/outputs/apk/debug/app-debug.apk"
if [ ! -f "$DEBUG_APK" ]; then
  echo "✖ No se encontró APK debug en $DEBUG_APK" >&2
  exit 1
fi

# --- Publicar ---
mkdir -p "$OUT"
cp "$RELEASE_APK" "$OUT/komi-staff-native-release.apk"
cp "$DEBUG_APK" "$OUT/komi-staff-native-debug.apk"

# --- Actualizar manifiesto estático para Serverless Functions en Vercel ---
if command -v node >/dev/null 2>&1; then
  ROOT="$ROOT" node -e '
    const crypto = require("crypto");
    const fs = require("fs");
    const path = require("path");
    const root = process.env.ROOT;
    const downloadsDir = path.join(root, "public", "downloads");
    const gradleKts = path.join(root, "android-native", "app", "build.gradle.kts");
    const gradleGroovy = path.join(root, "android", "app", "build.gradle");
    const gradlePath = fs.existsSync(gradleKts) ? gradleKts : gradleGroovy;
    const gradle = fs.existsSync(gradlePath) ? fs.readFileSync(gradlePath, "utf8") : "";
    const pick = (re, fb) => { const m = gradle.match(re); return m ? m[1] : fb; };
    const isSigned = (fp, size) => {
      let fd;
      try {
        fd = fs.openSync(fp, "r");
        const tail = Math.min(size, 4 * 1024 * 1024);
        const buf = Buffer.alloc(tail);
        fs.readSync(fd, buf, 0, tail, size - tail);
        if (buf.includes(Buffer.from("APK Sig Block 42"))) return true;
        if (buf.includes(Buffer.from("META-INF/")) && /\.(RSA|DSA|EC)$/i.test(buf.toString("latin1"))) return true;
      } catch {} finally { if (fd !== undefined) try { fs.closeSync(fd); } catch {} }
      return false;
    };
    const inspect = (variant, filename) => {
      const fp = path.join(downloadsDir, filename);
      const stat = fs.statSync(fp);
      const hash = crypto.createHash("sha256").update(fs.readFileSync(fp)).digest("hex").slice(0, 12);
      return {
        filename,
        downloadUrl: `/downloads/${filename}`,
        apiDownloadUrl: `/api/superadmin/apk/download?variant=${variant}`,
        exists: true,
        signed: isSigned(fp, stat.size),
        sizeBytes: stat.size,
        sizeMb: `${(stat.size / (1024 * 1024)).toFixed(2)} MB`,
        updatedAt: stat.mtime.toISOString(),
        hash,
      };
    };
    const manifest = {
      packageName: String(pick(/\bapplicationId(?:\s*=\s*|\s+)["\x27]([^"\x27]+)["\x27]/, "app.komi.staff")),
      version: String(pick(/\bversionName(?:\s*=\s*|\s+)["\x27]([^"\x27]+)["\x27]/, "3.0.0-native")),
      versionCode: Number(pick(/\bversionCode(?:\s*=\s*|\s+)(\d+)/, 23)),
      minSdk: Number(pick(/\bminSdk(?:Version)?(?:\s*=\s*|\s+)(\d+)/, 24)),
      targetSdk: Number(pick(/\btargetSdk(?:Version)?(?:\s*=\s*|\s+)(\d+)/, 35)),
      apks: {
        debug: inspect("debug", "komi-staff-native-debug.apk"),
        release: inspect("release", "komi-staff-native-release.apk"),
      },
    };
    fs.writeFileSync(path.join(root, "lib", "apk-manifest.json"), JSON.stringify(manifest, null, 2) + "\n");
    console.log("✔ lib/apk-manifest.json actualizado (" + manifest.version + " / Build " + manifest.versionCode + ")");
  '
fi

# --- Verificar que Android podrá instalarlos ---
if [ -n "$BUILD_TOOLS" ] && [ -x "$BUILD_TOOLS/apksigner" ]; then
  if [ "$HAS_KEYSTORE" -eq 1 ]; then
    "$BUILD_TOOLS/apksigner" verify "$OUT/komi-staff-native-release.apk" \
      && echo "✔ release nativo firmado y verificable (instalable)"
  fi
  "$BUILD_TOOLS/apksigner" verify "$OUT/komi-staff-native-debug.apk" \
    && echo "✔ debug nativo firmado y verificable (instalable)"

  if [ -x "$BUILD_TOOLS/aapt" ]; then
    { "$BUILD_TOOLS/aapt" dump badging "$OUT/komi-staff-native-release.apk" || true; } | head -1
  fi
fi

sha256sum "$OUT/komi-staff-native-release.apk" "$OUT/komi-staff-native-debug.apk"
