import { NextRequest, NextResponse } from "next/server";
import fs from "fs";
import path from "path";

export async function GET(req: NextRequest) {
  try {
    const debugPath = path.join(process.cwd(), "public", "downloads", "komi-staff-debug.apk");
    const releasePath = path.join(process.cwd(), "public", "downloads", "komi-staff-release.apk");

    const getFileInfo = (filePath: string, fallbackPath: string) => {
      let activePath = filePath;
      if (!fs.existsSync(activePath)) {
        activePath = fallbackPath;
      }

      if (fs.existsSync(activePath)) {
        const stat = fs.statSync(activePath);
        return {
          exists: true,
          sizeBytes: stat.size,
          sizeMb: (stat.size / (1024 * 1024)).toFixed(2) + " MB",
          updatedAt: stat.mtime.toISOString(),
        };
      }
      return { exists: false, sizeBytes: 0, sizeMb: "0 MB", updatedAt: null };
    };

    const debugInfo = getFileInfo(
      debugPath,
      path.join(process.cwd(), "android", "app", "build", "outputs", "apk", "debug", "app-debug.apk")
    );

    const releaseInfo = getFileInfo(
      releasePath,
      path.join(process.cwd(), "android", "app", "build", "outputs", "apk", "release", "app-release-unsigned.apk")
    );

    return NextResponse.json({
      ok: true,
      data: {
        packageName: "com.quebravazo.staff",
        version: "1.0",
        versionCode: 1,
        targetSdk: 34,
        minSdk: 24,
        apks: {
          debug: {
            filename: "komi-staff-debug.apk",
            downloadUrl: "/downloads/komi-staff-debug.apk",
            apiDownloadUrl: "/api/superadmin/apk/download?variant=debug",
            ...debugInfo,
          },
          release: {
            filename: "komi-staff-release.apk",
            downloadUrl: "/downloads/komi-staff-release.apk",
            apiDownloadUrl: "/api/superadmin/apk/download?variant=release",
            ...releaseInfo,
          },
        },
      },
    });
  } catch (err: any) {
    return NextResponse.json(
      { ok: false, error: err?.message || "Error al obtener información de APKs." },
      { status: 500 }
    );
  }
}
