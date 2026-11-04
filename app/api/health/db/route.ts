import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

/**
 * Diagnóstico de la conexión server-side a Supabase.
 * Sirve para confirmar que el servidor ya usa la nueva Secret key
 * (`sb_secret_...`) ANTES de revocar las JWT legacy.
 * No expone ninguna clave: sólo el tipo.
 */
export async function GET() {
  const started = Date.now();

  try {
    const admin = createAdminClient();
    const { count, error } = await admin
      .from("restaurants")
      .select("id", { count: "exact", head: true });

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
          latencyMs: Date.now() - started,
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
      latencyMs: Date.now() - started,
      restaurants: count ?? null,
    });
  } catch (err) {
    return NextResponse.json(
      {
        ok: false,
        error: err instanceof Error ? err.message : "Error desconocido",
      },
      { status: 500 }
    );
  }
}
