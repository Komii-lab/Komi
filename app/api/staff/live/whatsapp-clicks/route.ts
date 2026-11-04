import { NextRequest } from "next/server";
import { createAdminClient } from "@/lib/supabase/server";
import { getStaffToken, jsonError } from "@/lib/staff-device-token";

export const dynamic = "force-dynamic";

/** Clics en botones de WhatsApp (aviso del Super Admin). */
export async function GET(req: NextRequest) {
  const token = getStaffToken(req);
  if (!token || token.role !== "superadmin" || !token.verified) {
    return jsonError("Sólo el Super Admin puede consultar esta información.", 403);
  }

  const { searchParams } = new URL(req.url);
  const since = String(searchParams.get("since") ?? "").trim();
  const limit = Math.min(Math.max(Number(searchParams.get("limit")) || 20, 1), 50);

  try {
    const admin = createAdminClient();
    let query = admin
      .from("saas_activity_events")
      .select("id,event_type,page_path,source,metadata,created_at")
      .eq("event_type", "whatsapp_click")
      .order("created_at", { ascending: false })
      .limit(limit);

    if (since) query = query.gt("created_at", since);

    const { data, error } = await query;
    if (error) throw error;
    return Response.json({ ok: true, data: data ?? [] });
  } catch (err) {
    console.error("Error consultando clics de WhatsApp:", err);
    return Response.json({ ok: false, error: "Error consultando eventos." }, { status: 500 });
  }
}
