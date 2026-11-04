import { NextRequest } from "next/server";
import { createAdminClient } from "@/lib/supabase/server";
import { getStaffToken, jsonError } from "@/lib/staff-device-token";

export const dynamic = "force-dynamic";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Nombre del dueño de cada restaurante (para los resúmenes del Super Admin). */
export async function GET(req: NextRequest) {
  const token = getStaffToken(req);
  if (!token || token.role !== "superadmin" || !token.verified) {
    return jsonError("Sólo el Super Admin puede consultar esta información.", 403);
  }

  const { searchParams } = new URL(req.url);
  const ids = String(searchParams.get("ids") ?? "")
    .split(",")
    .map((id) => id.trim())
    .filter((id) => UUID_RE.test(id))
    .slice(0, 10);

  if (ids.length === 0) return Response.json({ ok: true, data: [] });

  try {
    const admin = createAdminClient();
    const { data, error } = await admin
      .from("admin_users")
      .select("restaurant_id,name,role")
      .eq("role", "owner")
      .in("restaurant_id", ids);

    if (error) throw error;
    return Response.json({ ok: true, data: data ?? [] });
  } catch (err) {
    console.error("Error consultando dueños:", err);
    return Response.json({ ok: false, error: "Error consultando dueños." }, { status: 500 });
  }
}
