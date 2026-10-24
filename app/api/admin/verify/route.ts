import { NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/server';
import { verifyAdminAuth } from '@/lib/security/admin-auth';
import { checkRateLimit, rateLimitedResponse } from '@/lib/security/rate-limit';

// Endpoint de verificación de sesión de personal.
// IMPORTANTE: ya NO acepta email/DNI arbitrarios. Solo devuelve los datos del
// usuario dueño del token firmado (evita enumeración de usuarios y filtrado de roles).
export async function POST(req: Request) {
  try {
    const rl = checkRateLimit(req, { group: 'admin:verify', limit: 240 });
    if (rl.limited) return rateLimitedResponse(rl.retryAfterSec);

    const auth = await verifyAdminAuth(req, {
      allowedRoles: ['owner', 'admin', 'superadmin', 'chef', 'cashier', 'staff'],
    });
    if (!auth.authorized || !auth.user) {
      return NextResponse.json({ admin: false, user: null }, { status: 401 });
    }

    const supabase = createAdminClient();
    const { data } = await supabase
      .from('admin_users')
      .select('id, name, role, permissions, restaurant_id, branch, dni, email, is_active')
      .eq('id', auth.user.uid)
      .maybeSingle();

    if (!data) {
      // Tokens de servicio (master key) o usuarios eliminados
      return NextResponse.json({
        admin: true,
        user: {
          id: auth.user.uid,
          name: auth.user.name,
          email: auth.user.email,
          role: auth.user.role,
          restaurant_id: auth.user.restaurantId || null,
          permissions: [],
        },
      });
    }

    if (data.is_active === false) {
      return NextResponse.json({ admin: false, user: null }, { status: 403 });
    }

    // Verificar si el restaurante tiene habilitado el módulo de Tienda Online por Super Admin
    const { data: modSetting } = await supabase
      .from('site_settings')
      .select('value')
      .eq('key', 'komi_saas_account_modules')
      .maybeSingle();

    const modulesMap: Record<string, { has_online_store?: boolean }> = modSetting?.value || {};
    const restId = data.restaurant_id || 'quebravazo';
    const mod = modulesMap[restId] || modulesMap['quebravazo'] || {};

    let currentPerms: string[] = Array.isArray(data.permissions) ? [...data.permissions] : [];
    if (mod.has_online_store === false) {
      currentPerms = currentPerms.filter((p) => p !== 'tab.store');
    }

    return NextResponse.json({
      admin: true,
      user: {
        id: data.id,
        name: data.name,
        email: data.email,
        role: data.role,
        permissions: currentPerms,
        restaurant_id: data.restaurant_id || null,
        branch: data.branch || null,
        dni: data.dni || null,
      },
    });
  } catch (err: any) {
    console.error('Error en verify:', err);
    return NextResponse.json({ admin: false, user: null, error: 'Error interno' }, { status: 500 });
  }
}
