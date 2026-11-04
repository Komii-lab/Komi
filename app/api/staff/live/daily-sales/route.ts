import { NextRequest } from "next/server";
import { createAdminClient } from "@/lib/supabase/server";
import { getStaffToken, jsonError } from "@/lib/staff-device-token";

export const dynamic = "force-dynamic";

/** Ventas del día de toda la plataforma (notificación diaria del Super Admin). */
export async function GET(req: NextRequest) {
  const token = getStaffToken(req);
  if (!token || token.role !== "superadmin" || !token.verified) {
    return jsonError("Sólo el Super Admin puede consultar esta información.", 403);
  }

  const { searchParams } = new URL(req.url);
  const since = String(searchParams.get("since") ?? "").trim();
  const limit = Math.min(Math.max(Number(searchParams.get("limit")) || 1000, 1), 1000);

  try {
    const admin = createAdminClient();
    let query = admin
      .from("waiter_orders")
      .select("restaurant_id,total,status,created_at")
      .order("created_at", { ascending: false })
      .limit(limit);

    if (since) query = query.gte("created_at", since);

    const { data, error } = await query;
    if (error) throw error;
    return Response.json({ ok: true, data: data ?? [] });
  } catch (err) {
    console.error("Error consultando ventas del día:", err);
    return Response.json({ ok: false, error: "Error consultando ventas." }, { status: 500 });
  }
}
