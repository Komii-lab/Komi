import { NextRequest } from "next/server";
import { createAdminClient } from "@/lib/supabase/server";
import { signStaffToken, jsonError } from "@/lib/staff-device-token";

export const dynamic = "force-dynamic";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const KNOWN_ROLES = new Set(["staff", "waiter", "chef", "cashier", "owner", "admin", "superadmin"]);

function normalizeRole(raw: unknown): string {
  const role = String(raw ?? "").toLowerCase().trim();
  if (role === "mozo" || role === "mesero" || role === "waiter") return "staff";
  if (role === "cocinero" || role === "cocina") return "chef";
  if (role === "cajero") return "cashier";
  if (role === "dueño" || role === "dueno") return "owner";
  return KNOWN_ROLES.has(role) ? role : "staff";
}

/**
 * Registra el dispositivo del APK y devuelve un token firmado.
 *
 * El rol y el restaurante se toman de admin_users cuando el `uid` existe:
 * el cliente no puede autoasignarse "superadmin".
 */
export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({} as Record<string, unknown>));
    const uid = String(body.uid ?? "").trim();
    const email = String(body.email ?? "").trim().toLowerCase();
    const rawRestaurantId = String(body.restaurantId ?? "").trim();
    const rawSlug = String(body.slug ?? "").trim();
    const requestedRole = normalizeRole(body.role);
    const userName = String(body.name ?? "").trim();

    const admin = createAdminClient();

    // 1) Resolver el restaurante (UUID directo o slug).
    let restaurantId = UUID_RE.test(rawRestaurantId) ? rawRestaurantId : UUID_RE.test(rawSlug) ? rawSlug : "";
    if (!restaurantId && rawSlug) {
      const { data } = await admin
        .from("restaurants")
        .select("id")
        .eq("slug", rawSlug.toLowerCase())
        .limit(1)
        .maybeSingle();
      if (data?.id) restaurantId = String(data.id);
    }

    // 2) Verificar el usuario contra la BD (fuente de verdad del rol).
    let role = requestedRole;
    let verified = false;

    if (uid) {
      const { data: user } = await admin
        .from("admin_users")
        .select("id, role, restaurant_id, name")
        .eq("id", uid)
        .maybeSingle();

      if (user) {
        verified = true;
        role = normalizeRole(user.role);
        if (!restaurantId && user.restaurant_id) restaurantId = String(user.restaurant_id);
      }
    }

    // El uid de Firebase no coincide con admin_users.id: el email sí.
    if (!verified && email.includes("@")) {
      const { data: userByEmail } = await admin
        .from("admin_users")
        .select("id, role, restaurant_id, name")
        .ilike("email", email)
        .limit(1)
        .maybeSingle();

      if (userByEmail) {
        verified = true;
        role = normalizeRole(userByEmail.role);
        if (!restaurantId && userByEmail.restaurant_id) restaurantId = String(userByEmail.restaurant_id);
      }
    }

    // Un dispositivo no verificado nunca puede reclamar superadmin.
    if (!verified && role === "superadmin") role = "staff";

    // El superadmin opera a nivel plataforma: no está atado a un restaurante.
    if (role === "superadmin") restaurantId = restaurantId || "platform";

    if (!restaurantId) {
      return jsonError("No se pudo identificar el restaurante de la sesión.", 400);
    }

    const { token, expiresAt } = signStaffToken({
      sub: uid || undefined,
      rid: restaurantId,
      role,
      verified,
    });

    return Response.json({
      ok: true,
      token,
      expiresAt,
      role,
      verified,
      restaurantId,
      name: userName || undefined,
    });
  } catch (err) {
    console.error("Error registrando dispositivo:", err);
    return Response.json({ ok: false, error: "Error registrando el dispositivo." }, { status: 500 });
  }
}
