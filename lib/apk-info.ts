import crypto from "crypto";
import fs from "fs";
import path from "path";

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
const GRADLE_FILE = path.join(process.cwd(), "android", "app", "build.gradle");

const DEBUG_CANDIDATES = [
  path.join(DOWNLOADS_DIR, "komi-staff-debug.apk"),
  // Alias histórico: mismo binario que el debug.
  path.join(DOWNLOADS_DIR, "komi-staff.apk"),
  path.join(process.cwd(), "android", "app", "build", "outputs", "apk", "debug", "app-debug.apk"),
];

const RELEASE_CANDIDATES = [
  path.join(DOWNLOADS_DIR, "komi-staff-release.apk"),
  path.join(process.cwd(), "android", "app", "build", "outputs", "apk", "release", "app-release.apk"),
  path.join(process.cwd(), "android", "app", "build", "outputs", "apk", "release", "app-release-unsigned.apk"),
];

const FILE_NAMES: Record<ApkVariant, string> = {
  debug: "komi-staff-debug.apk",
  release: "komi-staff-release.apk",
};

const DEFAULTS = {
  packageName: "app.komi.staff",
  version: "1.3",
  versionCode: 4,
  minSdk: 24,
  targetSdk: 34,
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

  const base = {
    filename: FILE_NAMES[variant],
    downloadUrl: `/downloads/${FILE_NAMES[variant]}`,
    apiDownloadUrl: `/api/superadmin/apk/download?variant=${variant}`,
  };

  if (!target) {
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

/** Lee versionCode / versionName / SDKs desde android/app/build.gradle (fuente de verdad del build). */
function readGradleConfig(): typeof DEFAULTS {
  try {
    const stat = fs.statSync(GRADLE_FILE);
    const key = `${stat.mtimeMs}:${stat.size}`;
    if (gradleCache && gradleCache.key === key) return gradleCache.data;

    const gradle = fs.readFileSync(GRADLE_FILE, "utf8");
    const pick = (regex: RegExp, fallback: string | number) => {
      const match = gradle.match(regex);
      return match ? match[1] : fallback;
    };

    const data = {
      packageName: String(pick(/applicationId\s+['"]([^'"]+)['"]/, DEFAULTS.packageName)),
      version: String(pick(/versionName\s+['"]([^'"]+)['"]/, DEFAULTS.version)),
      versionCode: Number(pick(/versionCode\s+(\d+)/, DEFAULTS.versionCode)),
      minSdk: Number(pick(/minSdk\s+(\d+)/, DEFAULTS.minSdk)),
      targetSdk: Number(pick(/targetSdk\s+(\d+)/, DEFAULTS.targetSdk)),
    };

    gradleCache = { key, data };
    return data;
  } catch {
    return DEFAULTS;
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
