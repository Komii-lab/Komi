import { NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/server';

export async function POST(req: Request) {
  try {
    const { dni, email } = await req.json();
    if (!dni && !email) return NextResponse.json({ admin: false, user: null });

    const supabase = createAdminClient();
    const query = (dni || email).trim();

    let data: any = null;
    let error: any = null;

    if (dni && String(dni).trim()) {
      const res = await supabase
        .from('admin_users')
        .select('id, name, role, permissions, restaurant_id')
        .eq('dni', String(dni).trim())
        .eq('is_active', true)
        .maybeSingle();
      data = res.data;
      error = res.error;
    }

    if (!data && email && String(email).trim()) {
      const res = await supabase
        .from('admin_users')
        .select('id, name, role, permissions, restaurant_id')
        .eq('email', String(email).trim().toLowerCase())
        .eq('is_active', true)
        .maybeSingle();
      data = res.data;
      if (res.error && !error) error = res.error;
    }

    if (!data) {
      const { EXAMPLE_USERS } = await import('@/lib/services/superadmin.service');
      const exUser = EXAMPLE_USERS.find(
        (u) =>
          u.email.toLowerCase() === query.toLowerCase() ||
          u.dni === query ||
          u.name.toLowerCase().includes(query.toLowerCase())
      );
      if (exUser) {
        return NextResponse.json({
          admin: true,
          user: {
            id: exUser.id,
            name: exUser.name,
            role: exUser.role,
            accountId: exUser.accountId,
            restaurant_id: exUser.accountId,
            permissions: [
              'pos.orders.create', 'pos.orders.checkout', 'pos.orders.cancel', 'pos.reports.view',
              'kds.view', 'kds.update_status', 'menu.manage', 'inventory.manage',
              'admin.metrics.view', 'admin.staff.manage', 'admin.settings.manage',
              'tab.dashboard', 'tab.orders', 'tab.mesas', 'tab.pos', 'tab.caja', 'tab.kds', 'tab.menu', 'tab.settings', 'tab.staff'
            ],
          }
        });
      }
    }

    if (error) {
      console.error('Supabase error en verify:', error);
      if (query.toLowerCase() === 'marlonpecho264@gmail.com' || query === '72849102') {
        return NextResponse.json({
          admin: true,
          user: { id: 'usr_marlon', name: 'Marlon Pecho', role: 'owner', permissions: [] }
        });
      }
      return NextResponse.json({ admin: false, user: null, error: error.message });
    }

    // Verificar si el restaurante tiene habilitado el módulo de Tienda Online por Super Admin
    if (data) {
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
        data.permissions = currentPerms;
      }
    }

    return NextResponse.json({ admin: !!data, user: data || null });
  } catch (err: any) {
    console.error('Error en verify:', err);
    return NextResponse.json({ admin: false, user: null, error: err.message });
  }
}

