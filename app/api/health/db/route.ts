import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/server";
import { verifyAdminAuth } from "@/lib/security/admin-auth";

export const dynamic = "force-dynamic";

/**
 * Diagnóstico de la conexión server-side a Supabase.
 * Para Super Admin confirma que el servidor usa la nueva Secret key
 * (`sb_secret_...`) ANTES de revocar las JWT legacy (sin exponer la clave).
 * Para peticiones no autenticadas devuelve sólo el estado y latencia mínima.
 */
export async function GET(req: Request) {
  const started = Date.now();
  const auth = await verifyAdminAuth(req, { allowedRoles: ["superadmin"] });

  try {
    const admin = createAdminClient();
    const { count, error } = await admin
      .from("restaurants")
      .select("id", { count: "exact", head: true });

    const latencyMs = Date.now() - started;

    if (!auth.authorized) {
      if (error) {
        return NextResponse.json({ ok: false, latencyMs }, { status: 503 });
      }
      return NextResponse.json({ ok: true, latencyMs });
    }

    const key = process.env.SUPABASE_SERVICE_ROLE_KEY || "";
    const keyType = key.startsWith("sb_secret_")
      ? "secret"
      : key.startsWith("eyJ")
        ? "legacy-jwt"
        : key
          ? "unknown"
          : "missing";

    if (error) {
      return NextResponse.json(
        {
          ok: false,
          keyType,
          latencyMs,
          error: error.message,
          hint:
            keyType === "legacy-jwt"
              ? "El servidor sigue con la key JWT legacy. Actualiza SUPABASE_SERVICE_ROLE_KEY a sb_secret_... y redesplega antes de revocar."
              : "La key nueva no pudo autenticar contra Supabase.",
        },
        { status: 503 }
      );
    }

    return NextResponse.json({
      ok: true,
      keyType,
      latencyMs,
      restaurants: count ?? null,
    });
  } catch (err) {
    if (!auth.authorized) {
      return NextResponse.json(
        { ok: false, latencyMs: Date.now() - started },
        { status: 500 }
      );
    }
    return NextResponse.json(
      {
        ok: false,
        error: err instanceof Error ? err.message : "Error desconocido",
      },
      { status: 500 }
    );
  }
}
