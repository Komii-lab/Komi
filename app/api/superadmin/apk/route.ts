import { NextResponse } from "next/server";
import { getApkMetadata } from "@/lib/apk-info";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    return NextResponse.json({ ok: true, data: getApkMetadata() });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "Error al obtener información de APKs." },
      { status: 500 }
    );
  }
}
