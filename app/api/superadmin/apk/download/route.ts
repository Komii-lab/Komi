import { NextRequest, NextResponse } from "next/server";
import fs from "fs";
import { resolveApkPath, type ApkVariant } from "@/lib/apk-info";
import apkManifest from "@/lib/apk-manifest.json";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const variant: ApkVariant = searchParams.get("variant") === "debug" ? "debug" : "release";
    const fileName = variant === "release" ? "komi-staff-native-release.apk" : "komi-staff-native-debug.apk";

    // En Vercel, servir el APK estático directamente desde CDN sin pasar por Serverless Function
    if (process.env.VERCEL === "1") {
      const hash = apkManifest.apks?.[variant]?.hash;
      const cacheBuster = hash ? `?v=${encodeURIComponent(hash)}` : "";
      return NextResponse.redirect(new URL(`/downloads/${fileName}${cacheBuster}`, req.url), 307);
    }

    const targetPath = resolveApkPath(variant);

    if (!targetPath) {
      return NextResponse.json(
        { ok: false, error: "El archivo APK no se encuentra compilado en el servidor." },
        { status: 404 }
      );
    }

    const stat = fs.statSync(targetPath);
    const fileBuffer = fs.readFileSync(targetPath);

    return new Response(new Uint8Array(fileBuffer), {
      status: 200,
      headers: {
        "Content-Type": "application/vnd.android.package-archive",
        "Content-Disposition": `attachment; filename="${fileName}"`,
        "Content-Length": stat.size.toString(),
        "Cache-Control": "no-store, no-cache, must-revalidate",
      },
    });
  } catch (err) {
    console.error("Error al descargar APK:", err);
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "Error al procesar la descarga del APK." },
      { status: 500 }
    );
  }
}
