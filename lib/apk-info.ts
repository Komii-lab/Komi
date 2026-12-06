import crypto from "crypto";
import fs from "fs";
import path from "path";
import apkManifest from "./apk-manifest.json";

export type ApkVariant = "debug" | "release";

export interface ApkFileDetails {
  filename: string;
  exists: boolean;
  /** `true` si el APK tiene firma v2/v3 válida (instalable) o firma v1 (META-INF). */
  signed: boolean;
  sizeBytes: number;
  sizeMb: string;
  updatedAt: string | null;
  /** Hash corto del contenido: se usa como `?v=` para romper la caché del navegador/CDN. */
  hash: string;
  downloadUrl: string;
  apiDownloadUrl: string;
}

export interface ApkMetadata {
  packageName: string;
  version: string;
  versionCode: number;
  minSdk: number;
  targetSdk: number;
  apks: Record<ApkVariant, ApkFileDetails>;
}

const DOWNLOADS_DIR = path.join(process.cwd(), "public", "downloads");
const GRADLE_FILES = [
  path.join(process.cwd(), "android-native", "app", "build.gradle.kts"),
  path.join(process.cwd(), "android", "app", "build.gradle"),
];

const RELEASE_CANDIDATES = [
  path.join(DOWNLOADS_DIR, "komi-staff-native-release.apk"),
  path.join(process.cwd(), "android-native", "app", "build", "outputs", "apk", "release", "app-release.apk"),
  path.join(DOWNLOADS_DIR, "komi-staff-release.apk"),
];

const DEBUG_CANDIDATES = [
  path.join(DOWNLOADS_DIR, "komi-staff-native-debug.apk"),
  path.join(process.cwd(), "android-native", "app", "build", "outputs", "apk", "debug", "app-debug.apk"),
  path.join(DOWNLOADS_DIR, "komi-staff-debug.apk"),
];

const FILE_NAMES: Record<ApkVariant, string> = {
  release: "komi-staff-native-release.apk",
  debug: "komi-staff-native-debug.apk",
};

const DEFAULTS = {
  packageName: "app.komi.staff",
  version: "3.0.0-native",
  versionCode: 23,
  minSdk: 24,
  targetSdk: 35,
};

// Cache en memoria: evita recalcular el hash de un APK de 18 MB en cada request.
const infoCache = new Map<string, { key: string; details: ApkFileDetails }>();
let gradleCache: { key: string; data: typeof DEFAULTS } | null = null;

/** Detecta firma APK: bloque v2/v3 ("APK Sig Block 42") o entradas META-INF de firma v1. */
function isApkSigned(filePath: string, size: number): boolean {
  let fd: number | undefined;
  try {
    fd = fs.openSync(filePath, "r");

    // 1) Firma v2/v3: el bloque de firma va justo antes del directorio central,
    //    así que basta con revisar la cola del archivo.
    const tailSize = Math.min(size, 4 * 1024 * 1024);
    const buffer = Buffer.alloc(tailSize);
    fs.readSync(fd, buffer, 0, tailSize, size - tailSize);
    if (buffer.includes(Buffer.from("APK Sig Block 42"))) return true;

    // 2) Firma v1/JAR: nombre de archivo de firma dentro del zip.
    if (buffer.includes(Buffer.from("META-INF/")) && /\.(RSA|DSA|EC)$/i.test(buffer.toString("latin1"))) {
      return true;
    }

    return false;
  } catch {
    return false;
  } finally {
    if (fd !== undefined) {
      try {
        fs.closeSync(fd);
      } catch {
        /* noop */
      }
    }
  }
}

/** Devuelve la ruta real del APK (public/downloads o salida de Gradle), o null si no existe. */
export function resolveApkPath(variant: ApkVariant): string | null {
  const candidates = variant === "debug" ? DEBUG_CANDIDATES : RELEASE_CANDIDATES;
  return (
    candidates.find((candidate) => {
      try {
        return fs.existsSync(candidate) && fs.statSync(candidate).isFile();
      } catch {
        return false;
      }
    }) ?? null
  );
}

function buildDetails(variant: ApkVariant): ApkFileDetails {
  const target = resolveApkPath(variant);
  const inDownloadsDir = Boolean(target && path.dirname(target) === DOWNLOADS_DIR);
  const filename = inDownloadsDir && target ? path.basename(target) : FILE_NAMES[variant];
  const downloadUrl = !target
    ? `/downloads/${FILE_NAMES[variant]}`
    : inDownloadsDir
      ? `/downloads/${filename}`
      : `/api/superadmin/apk/download?variant=${variant}`;

  const base = {
    filename,
    downloadUrl,
    apiDownloadUrl: `/api/superadmin/apk/download?variant=${variant}`,
  };

  if (!target) {
    const manifestEntry = (apkManifest as ApkMetadata)?.apks?.[variant];
    if (manifestEntry?.exists) {
      return {
        ...base,
        ...manifestEntry,
      };
    }
    return {
      ...base,
      exists: false,
      signed: false,
      sizeBytes: 0,
      sizeMb: "0 MB",
      updatedAt: null,
      hash: "0",
    };
  }

  const stat = fs.statSync(target);
  const cacheKey = `${target}:${stat.size}:${stat.mtimeMs}`;
  const cached = infoCache.get(variant);
  if (cached && cached.key === cacheKey) return cached.details;

  const hash = crypto.createHash("sha256").update(fs.readFileSync(target)).digest("hex").slice(0, 12);

  const details: ApkFileDetails = {
    ...base,
    exists: true,
    signed: isApkSigned(target, stat.size),
    sizeBytes: stat.size,
    sizeMb: `${(stat.size / (1024 * 1024)).toFixed(2)} MB`,
    updatedAt: stat.mtime.toISOString(),
    hash,
  };

  infoCache.set(variant, { key: cacheKey, details });
  return details;
}

function resolveGradleFile(): string | null {
  return (
    GRADLE_FILES.find((candidate) => {
      try {
        return fs.existsSync(candidate) && fs.statSync(candidate).isFile();
      } catch {
        return false;
      }
    }) ?? null
  );
}

function manifestGradleFallback(): typeof DEFAULTS {
  const m = apkManifest as Partial<ApkMetadata> | undefined;
  return {
    packageName: m?.packageName || DEFAULTS.packageName,
    version: m?.version || DEFAULTS.version,
    versionCode: typeof m?.versionCode === "number" ? m.versionCode : DEFAULTS.versionCode,
    minSdk: typeof m?.minSdk === "number" ? m.minSdk : DEFAULTS.minSdk,
    targetSdk: typeof m?.targetSdk === "number" ? m.targetSdk : DEFAULTS.targetSdk,
  };
}

/** Lee versionCode / versionName / SDKs desde build.gradle.kts o build.gradle (fuente de verdad del build). */
function readGradleConfig(): typeof DEFAULTS {
  try {
    const gradleFile = resolveGradleFile();
    if (!gradleFile) return manifestGradleFallback();

    const stat = fs.statSync(gradleFile);
    const key = `${gradleFile}:${stat.mtimeMs}:${stat.size}`;
    if (gradleCache && gradleCache.key === key) return gradleCache.data;

    const gradle = fs.readFileSync(gradleFile, "utf8");
    const pick = (regex: RegExp, fallback: string | number) => {
      const match = gradle.match(regex);
      return match ? match[1] : fallback;
    };

    const fallback = manifestGradleFallback();
    const data = {
      packageName: String(pick(/\bapplicationId(?:\s*=\s*|\s+)['"]([^'"]+)['"]/, fallback.packageName)),
      version: String(pick(/\bversionName(?:\s*=\s*|\s+)['"]([^'"]+)['"]/, fallback.version)),
      versionCode: Number(pick(/\bversionCode(?:\s*=\s*|\s+)(\d+)/, fallback.versionCode)),
      minSdk: Number(pick(/\bminSdk(?:Version)?(?:\s*=\s*|\s+)(\d+)/, fallback.minSdk)),
      targetSdk: Number(pick(/\btargetSdk(?:Version)?(?:\s*=\s*|\s+)(\d+)/, fallback.targetSdk)),
    };

    gradleCache = { key, data };
    return data;
  } catch {
    return manifestGradleFallback();
  }
}

export function getApkMetadata(): ApkMetadata {
  const gradle = readGradleConfig();
  return {
    ...gradle,
    apks: {
      debug: buildDetails("debug"),
      release: buildDetails("release"),
    },
  };
}
