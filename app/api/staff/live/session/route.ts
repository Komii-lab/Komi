import { NextRequest } from "next/server";
import { createAdminClient } from "@/lib/supabase/server";
import { signStaffToken, jsonError } from "@/lib/staff-device-token";
import { verifyAdminAuth } from "@/lib/security/admin-auth";

export const dynamic = "force-dynamic";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const KNOWN_ROLES = new Set(["staff", "waiter", "chef", "cashier", "owner", "admin", "superadmin"]);
const ALLOWED_SESSION_ROLES = [
  "owner",
  "admin",
  "superadmin",
  "chef",
  "cashier",
  "staff",
  "waiter",
  "mozo",
  "mesero",
  "cocinero",
  "cocina",
  "cajero",
  "dueño",
  "dueno",
];

interface AdminUserRow {
  id: string;
  role: string | null;
  restaurant_id: string | null;
  name: string | null;
  is_active: boolean | null;
}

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
 * Requiere sesión autenticada (`verifyAdminAuth`). El rol y el restaurante
 * autoritativos se toman del token verificado y de `admin_users`.
 */
export async function POST(req: NextRequest) {
  try {
    const auth = await verifyAdminAuth(req, { allowedRoles: ALLOWED_SESSION_ROLES });
    if (!auth.authorized || !auth.user) {
      return jsonError(auth.error || "No autorizado.", 401);
    }

    const body = await req.json().catch(() => ({} as Record<string, unknown>));
    const authUid = String(auth.user.uid ?? "").trim();
    const authEmail = String(auth.user.email ?? "").trim().toLowerCase();

    const admin = createAdminClient();

    // 1) Verificar el usuario contra la BD usando identidad autenticada (nunca del body).
    let dbUser: AdminUserRow | null = null;

    if (authUid && UUID_RE.test(authUid)) {
      const { data: userById } = await admin
        .from("admin_users")
        .select("id, role, restaurant_id, name, is_active")
        .eq("id", authUid)
        .maybeSingle();

      if (userById) {
        dbUser = userById as AdminUserRow;
      }
    }

    if (!dbUser && authEmail.includes("@")) {
      const { data: userByEmail } = await admin
        .from("admin_users")
        .select("id, role, restaurant_id, name, is_active")
        .ilike("email", authEmail)
        .limit(1)
        .maybeSingle();

      if (userByEmail) {
        dbUser = userByEmail as AdminUserRow;
      }
    }

    if (dbUser && dbUser.is_active === false) {
      return jsonError("Usuario inactivo.", 403);
    }

    // 2) Rol y restaurante autoritativos.
    const role = auth.user.isSuperAdmin
      ? "superadmin"
      : normalizeRole(dbUser?.role || auth.user.role);

    let restaurantId = "";
    if (auth.user.isSuperAdmin || role === "superadmin") {
      const rawRestaurantId = String(body.restaurantId ?? "").trim();
      const rawSlug = String(body.slug ?? "").trim();
      if (UUID_RE.test(rawRestaurantId)) {
        restaurantId = rawRestaurantId;
      } else if (UUID_RE.test(rawSlug)) {
        restaurantId = rawSlug;
      } else if (rawSlug) {
        const { data } = await admin
          .from("restaurants")
          .select("id")
          .eq("slug", rawSlug.toLowerCase())
          .limit(1)
          .maybeSingle();
        if (data?.id) restaurantId = String(data.id);
      }
      restaurantId = restaurantId || "platform";
    } else {
      // Usuarios no-superadmin: ignorar overrides del body para evitar spoofing cross-tenant.
      restaurantId = String(dbUser?.restaurant_id || auth.user.restaurantId || "").trim();
    }

    if (!restaurantId) {
      return jsonError("No se pudo identificar el restaurante de la sesión.", 400);
    }

    const userName = String(dbUser?.name || auth.user.name || body.name || "").trim();

    const { token, expiresAt } = signStaffToken({
      sub: dbUser?.id || auth.user.uid || undefined,
      rid: restaurantId,
      role,
      verified: true,
    });

    return Response.json({
      ok: true,
      token,
      expiresAt,
      role,
      verified: true,
      restaurantId,
      name: userName || undefined,
    });
  } catch (err) {
    console.error("Error registrando dispositivo:", err);
    return Response.json({ ok: false, error: "Error registrando el dispositivo." }, { status: 500 });
  }
}
