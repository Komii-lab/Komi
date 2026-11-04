import { NextRequest } from "next/server";
import { createAdminClient } from "@/lib/supabase/server";
import { getStaffToken, jsonError } from "@/lib/staff-device-token";

export const dynamic = "force-dynamic";

const ORDER_FIELDS =
  "id,status,table_number,order_type,restaurant_id,waiter_name,customer_name,items,total,payment_status,payment_method,created_at,updated_at";

/**
 * Pedidos del restaurante del dispositivo. Reemplaza la consulta directa
 * del APK a Supabase (que llevaba la service_role key embebida).
 */
export async function GET(req: NextRequest) {
  const token = getStaffToken(req);
  if (!token) return jsonError("Token de dispositivo inválido.");

  const { searchParams } = new URL(req.url);
  const requested = String(searchParams.get("restaurantId") ?? "").trim();
  const limit = Math.min(Math.max(Number(searchParams.get("limit")) || 25, 1), 50);

  // Aislamiento multi-tenant: sólo el restaurante del token.
  const restaurantId = token.role === "superadmin" ? requested || token.rid : token.rid;
  if (requested && token.role !== "superadmin" && requested !== token.rid) {
    return jsonError("El token no corresponde a ese restaurante.", 403);
  }
  if (!restaurantId || restaurantId === "platform") {
    return Response.json({ ok: true, data: [] });
  }

  try {
    const admin = createAdminClient();
    const { data, error } = await admin
      .from("waiter_orders")
      .select(ORDER_FIELDS)
      .eq("restaurant_id", restaurantId)
      .order("updated_at", { ascending: false })
      .limit(limit);

    if (error) throw error;
    return Response.json({ ok: true, data: data ?? [] });
  } catch (err) {
    console.error("Error consultando pedidos en vivo:", err);
    return Response.json({ ok: false, error: "Error consultando pedidos." }, { status: 500 });
  }
}
