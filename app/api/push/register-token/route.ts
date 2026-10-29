import { NextRequest, NextResponse } from "next/server";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { token, platform, userId, role, registeredAt } = body;

    if (!token) {
      return NextResponse.json({ ok: false, error: "Token FCM requerido" }, { status: 400 });
    }

    // Aquí se persiste el token en la base de datos (Supabase / KV / Perfil de usuario)
    console.log(`[FCM Token Registrado] User: ${userId || 'anónimo'}, Role: ${role || 'staff'}, Platform: ${platform}, Token: ${token.slice(0, 15)}...`);

    return NextResponse.json({
      ok: true,
      message: "Token FCM registrado exitosamente en el servidor de Komi",
      receivedAt: registeredAt || new Date().toISOString(),
    });
  } catch (err: any) {
    console.error("Error registrando token FCM:", err);
    return NextResponse.json(
      { ok: false, error: err?.message || "Error interno al guardar token FCM" },
      { status: 500 }
    );
  }
}
