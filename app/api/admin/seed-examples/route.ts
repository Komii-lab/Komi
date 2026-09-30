import { NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/server';
import { EXAMPLE_ACCOUNTS, EXAMPLE_USERS } from '@/lib/services/superadmin.service';
import bcrypt from 'bcryptjs';

export async function POST() {
  try {
    const supabase = createAdminClient();
    const defaultPasswordHash = await bcrypt.hash('123456', 10);

    // 1. Insertar / Actualizar restaurantes
    for (const acc of EXAMPLE_ACCOUNTS) {
      await supabase
        .from('restaurants')
        .upsert(
          {
            id: acc.id,
            name: acc.name,
            slug: acc.slug,
            domain: acc.domain,
            phone: acc.phone,
            email: acc.ownerEmail,
            address: acc.address,
            plan: acc.planId.replace('plan_', ''),
            status: 'active',
          },
          { onConflict: 'slug' }
        );
    }

    // 2. Insertar / Actualizar usuarios con roles
    for (const u of EXAMPLE_USERS) {
      await supabase
        .from('admin_users')
        .upsert(
          {
            id: u.id,
            email: u.email.toLowerCase().trim(),
            name: u.name,
            dni: u.dni || '70000000',
            role: u.role,
            restaurant_id: u.accountId,
            branch: u.accountName,
            is_active: true,
            password_hash: defaultPasswordHash,
            permissions: [
              'pos.orders.create',
              'pos.orders.checkout',
              'pos.orders.cancel',
              'pos.reports.view',
              'kds.view',
              'kds.update_status',
              'menu.manage',
              'inventory.manage',
              'admin.metrics.view',
              'admin.staff.manage',
              'admin.settings.manage',
              'tab.dashboard',
              'tab.orders',
              'tab.mesas',
              'tab.pos',
              'tab.caja',
              'tab.kds',
              'tab.menu',
              'tab.settings',
              'tab.staff',
            ],
          },
          { onConflict: 'email' }
        );
    }

    return NextResponse.json({
      ok: true,
      message: 'Cuentas de ejemplo sincronizadas exitosamente en el sistema',
      accounts: EXAMPLE_ACCOUNTS.map((a) => ({ id: a.id, name: a.name, slug: a.slug, plan: a.planName })),
      usersCount: EXAMPLE_USERS.length,
    });
  } catch (err: any) {
    return NextResponse.json({ ok: false, error: err.message }, { status: 500 });
  }
}

export async function GET() {
  return POST();
}
