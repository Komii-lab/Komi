import { NextRequest, NextResponse } from "next/server";
import fs from "fs";
import path from "path";

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const variant = searchParams.get("variant") === "release" ? "release" : "debug";
    const fileName = variant === "release" ? "komi-staff-release.apk" : "komi-staff-debug.apk";

    // Intentar buscar en public/downloads/ o directamente en android/app/build/...
    const possiblePaths = [
      path.join(process.cwd(), "public", "downloads", fileName),
      path.join(process.cwd(), "public", "downloads", "komi-staff.apk"),
      path.join("/home/mp/Escritorio", "Komi-Staff.apk"),
      variant === "release"
        ? path.join(process.cwd(), "android", "app", "build", "outputs", "apk", "release", "app-release-unsigned.apk")
        : path.join(process.cwd(), "android", "app", "build", "outputs", "apk", "debug", "app-debug.apk"),
    ];

    let targetPath = "";
    for (const p of possiblePaths) {
      if (fs.existsSync(p)) {
        targetPath = p;
        break;
      }
    }

    if (!targetPath) {
      return NextResponse.json(
        { ok: false, error: "El archivo APK no se encuentra compilado en el servidor." },
        { status: 404 }
      );
    }

    const stat = fs.statSync(targetPath);
    const fileBuffer = fs.readFileSync(targetPath);

    return new Response(fileBuffer, {
      status: 200,
      headers: {
        "Content-Type": "application/vnd.android.package-archive",
        "Content-Disposition": `attachment; filename="${fileName}"`,
        "Content-Length": stat.size.toString(),
        "Cache-Control": "public, max-age=3600, must-revalidate",
      },
    });
  } catch (err: any) {
    console.error("Error al descargar APK:", err);
    return NextResponse.json(
      { ok: false, error: err?.message || "Error al procesar la descarga del APK." },
      { status: 500 }
    );
  }
}
