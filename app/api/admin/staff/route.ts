import { NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/server';
import bcrypt from 'bcryptjs';
import { verifyAdminAuth, unauthorizedAdminResponse } from '@/lib/security/admin-auth';
import { resolveTenantFromRequest } from '@/lib/tenant-resolver';
import { getTenantPlanLimits } from '@/lib/services/plan-limits';
import { memoryCache } from '@/lib/cache/memory-cache';

const VALID_ROLES = ['admin', 'staff', 'chef', 'owner', 'cashier', 'superadmin'];

const TENANT_DEMO_STAFF: Record<string, any[]> = {
  'quebravazo': [
    {
      id: 'usr_marlon',
      name: 'Marlon Pecho',
      email: 'marlonpecho264@gmail.com',
      dni: '72849102',
      role: 'owner',
      branch: 'QUEBRAVAZO! PRINCIPAL',
      base_salary: 0,
      is_active: true,
      permissions: ['pos.orders.create', 'pos.orders.checkout', 'pos.orders.cancel', 'pos.reports.view', 'kds.view', 'kds.update_status', 'menu.manage', 'inventory.manage', 'admin.metrics.view', 'admin.staff.manage', 'admin.settings.manage'],
      created_at: new Date(Date.now() - 3600000 * 24 * 30).toISOString(),
    },
    {
      id: 'usr_cajero1',
      name: 'Cajero 1',
      email: 'cajero1@quebravazo.com',
      dni: '81920394',
      role: 'cashier',
      branch: 'QUEBRAVAZO! PRINCIPAL',
      base_salary: 1200,
      is_active: true,
      permissions: ['pos.orders.create', 'pos.orders.checkout', 'pos.reports.view'],
      created_at: new Date(Date.now() - 3600000 * 24 * 10).toISOString(),
    }
  ],
  'el-bajonero': [
    {
      id: 'usr_carlos_baj',
      name: 'Carlos Mendoza',
      email: 'carlos@elbajonero.pe',
      dni: '45812903',
      role: 'owner',
      branch: 'El Bajonero Principal',
      base_salary: 0,
      is_active: true,
      permissions: ['pos.orders.create', 'pos.orders.checkout', 'pos.orders.cancel', 'pos.reports.view', 'kds.view', 'kds.update_status', 'menu.manage', 'inventory.manage', 'admin.metrics.view', 'admin.staff.manage', 'admin.settings.manage'],
      created_at: new Date(Date.now() - 3600000 * 24 * 30).toISOString(),
    },
    {
      id: 'usr_lucia_baj',
      name: 'Lucía Paredes',
      email: 'lucia.caja@elbajonero.pe',
      dni: '45812904',
      role: 'cashier',
      branch: 'El Bajonero Principal',
      base_salary: 1200,
      is_active: true,
      permissions: ['pos.orders.create', 'pos.orders.checkout', 'pos.reports.view'],
      created_at: new Date(Date.now() - 3600000 * 24 * 10).toISOString(),
    },
    {
      id: 'usr_marcos_baj',
      name: 'Marcos Rivas',
      email: 'marcos.mozo@elbajonero.pe',
      dni: '45812905',
      role: 'staff',
      branch: 'El Bajonero Principal',
      base_salary: 1100,
      is_active: true,
      permissions: ['pos.orders.create', 'tab.mesas', 'tab.pos'],
      created_at: new Date(Date.now() - 3600000 * 24 * 5).toISOString(),
    }
  ],
  'el-arrecife': [
    {
      id: 'usr_walter_arr',
      name: 'Walter Mendoza',
      email: 'walter@elarrecife.pe',
      dni: '70918270',
      role: 'owner',
      branch: 'El Arrecife Marino Chorrillos',
      base_salary: 0,
      is_active: true,
      permissions: ['pos.orders.create', 'pos.orders.checkout', 'pos.orders.cancel', 'pos.reports.view', 'kds.view', 'kds.update_status', 'menu.manage', 'inventory.manage', 'admin.metrics.view', 'admin.staff.manage', 'admin.settings.manage'],
      created_at: new Date(Date.now() - 3600000 * 24 * 30).toISOString(),
    },
    {
      id: 'usr_rosa_arr',
      name: 'Rosa Palomino',
      email: 'rosa.caja@elarrecife.pe',
      dni: '70918271',
      role: 'cashier',
      branch: 'El Arrecife Marino Chorrillos',
      base_salary: 1250,
      is_active: true,
      permissions: ['pos.orders.create', 'pos.orders.checkout', 'pos.reports.view'],
      created_at: new Date(Date.now() - 3600000 * 24 * 10).toISOString(),
    }
  ],
  'el-rincon-criollo': [
    {
      id: 'usr_donlucho_rin',
      name: 'Don Lucho Ramos',
      email: 'donlucho@elrinconcriollo.pe',
      dni: '09321458',
      role: 'owner',
      branch: 'El Rincón SJL',
      base_salary: 0,
      is_active: true,
      permissions: ['pos.orders.create', 'pos.orders.checkout', 'pos.orders.cancel', 'pos.reports.view', 'kds.view', 'kds.update_status', 'menu.manage', 'inventory.manage', 'admin.metrics.view', 'admin.staff.manage', 'admin.settings.manage'],
      created_at: new Date(Date.now() - 3600000 * 24 * 30).toISOString(),
    },
    {
      id: 'usr_maria_rin',
      name: 'María Ramos',
      email: 'maria.caja@elrinconcriollo.pe',
      dni: '09321459',
      role: 'cashier',
      branch: 'El Rincón SJL',
      base_salary: 1200,
      is_active: true,
      permissions: ['pos.orders.create', 'pos.orders.checkout', 'pos.reports.view'],
      created_at: new Date(Date.now() - 3600000 * 24 * 10).toISOString(),
    }
  ]
};

function getFallbackStaff(slug: string, isDefault: boolean) {
  if (isDefault) return TENANT_DEMO_STAFF['quebravazo'] || [];
  return TENANT_DEMO_STAFF[slug] || [];
}

export async function GET(req: Request) {
  try {
    const auth = await verifyAdminAuth(req, { allowedRoles: ['owner', 'admin', 'superadmin'] });
    if (!auth.authorized || !auth.user) {
      return unauthorizedAdminResponse(auth.error || 'Acceso Denegado: Se requieren privilegios de Administrador o Dueño.');
    }

    const tenant = await resolveTenantFromRequest(req);
    const planInfo = await getTenantPlanLimits(tenant);
    const tenantId = tenant.id;
    const isDefault = Boolean(tenant.is_default || tenant.slug === 'quebravazo');
    const fallbackStaff = getFallbackStaff(tenant.slug, isDefault);

    const staffData = await memoryCache.getOrSet(
      `admin:staff:${tenant.slug || tenantId}`,
      async () => {
        const supabase = createAdminClient();
        
        // First attempt to query with new columns
        let staffQuery = supabase
          .from('admin_users')
          .select('id, email, name, dni, role, is_active, created_at, branch, base_salary, permissions, restaurant_id');

        if (isDefault) {
          staffQuery = staffQuery.or(`restaurant_id.eq.${tenantId},restaurant_id.is.null`);
        } else {
          staffQuery = staffQuery.eq('restaurant_id', tenantId);
        }

        let { data, error } = await staffQuery.order('name');

        // If new columns are missing, fallback to standard columns
        if (error) {
          console.warn('Querying standard admin_users columns:', error.message);
          let fallbackQuery = supabase
            .from('admin_users')
            .select('id, email, name, dni, role, is_active, created_at');
            
          if (!isDefault) {
            return fallbackStaff;
          }

          const fallback = await fallbackQuery.order('name');
          if (fallback.error) {
            console.error('Supabase admin_users error, returning demo fallback:', fallback.error);
            return fallbackStaff;
          }

          const defaultBranch = tenant.name || 'Sucursal Principal';
          data = (fallback.data || []).map((u: any) => ({
            ...u,
            branch: defaultBranch,
            base_salary: 0,
            permissions: [],
          }));
        } else {
          const defaultBranch = tenant.name || 'Sucursal Principal';
          data = (data || []).map((u: any) => ({
            ...u,
            branch: u.branch || defaultBranch,
            base_salary: u.base_salary ? Number(u.base_salary) : 0,
            permissions: Array.isArray(u.permissions) ? u.permissions : [],
          }));
        }

        if (!data || data.length === 0) {
          return fallbackStaff;
        }

        return data;
      },
      60
    );

    return NextResponse.json({ data: staffData, plan: planInfo });
  } catch (err: any) {
    console.error('Error in GET /api/admin/staff:', err);
    return NextResponse.json({ data: [] });
  }
}

export async function POST(req: Request) {
  const auth = await verifyAdminAuth(req);
  if (!auth.authorized) {
    return unauthorizedAdminResponse(auth.error);
  }
  try {
    const { name, email, dni, password, role, branch, base_salary, permissions } = await req.json();
    if (!name || !email || !password) {
      return NextResponse.json({ ok: false, error: 'Nombre, email y contraseña requeridos' }, { status: 400 });
    }

    const dniTrim = (dni || '').trim();
    if (dniTrim && !/^\d{8}$/.test(dniTrim)) {
      return NextResponse.json({ ok: false, error: 'El DNI debe tener 8 dígitos' }, { status: 400 });
    }

    const userRole = VALID_ROLES.includes(role) ? role : 'staff';
    if (password.length < 6) {
      return NextResponse.json({ ok: false, error: 'La contraseña debe tener al menos 6 caracteres' }, { status: 400 });
    }

    const supabase = createAdminClient();
    const emailLower = email.toLowerCase().trim();

    const { data: existing } = await supabase
      .from('admin_users')
      .select('id')
      .eq('email', emailLower)
      .maybeSingle();

    if (existing) {
      return NextResponse.json({ ok: false, error: 'Este email ya está registrado' }, { status: 400 });
    }

    if (dniTrim) {
      const { data: existingDni } = await supabase
        .from('admin_users')
        .select('id')
        .eq('dni', dniTrim)
        .maybeSingle();

      if (existingDni) {
        return NextResponse.json({ ok: false, error: 'Este DNI ya está registrado' }, { status: 400 });
      }
    }

    const tenant = await resolveTenantFromRequest(req);
    const targetRestId = auth.user?.restaurantId || tenant.id;
    const planInfo = await getTenantPlanLimits(tenant);

    // Validar estado de la suscripción del restaurante
    if (planInfo.subscription?.isBlocked && !auth.user?.isSuperAdmin) {
      return NextResponse.json(
        {
          ok: false,
          error: planInfo.subscription.message || 'La suscripción del restaurante no está activa. Regulariza tu membresía para continuar.',
          subscription_blocked: true,
        },
        { status: 403 }
      );
    }

    // Validar límite de usuarios activos del plan SaaS
    if (planInfo.limits.usersLimitType === 'hard') {
      let countQuery = supabase
        .from('admin_users')
        .select('id', { count: 'exact', head: true })
        .eq('is_active', true);

      if (targetRestId) {
        countQuery = countQuery.eq('restaurant_id', targetRestId);
      }

      const { count: staffCount } = await countQuery;
      if (typeof staffCount === 'number' && staffCount >= planInfo.limits.maxUsers) {
        return NextResponse.json({
          ok: false,
          error: `Has superado el límite de usuarios de tu plan (${planInfo.planName}: máximo ${planInfo.limits.maxUsers} usuarios). Actualiza tu plan en SuperAdmin para registrar más personal.`
        }, { status: 403 });
      }
    }

    const password_hash = await bcrypt.hash(password, 10);
    const numericSalary = base_salary !== undefined && !isNaN(Number(base_salary)) ? Number(base_salary) : 0;
    const defaultBranch = tenant.name || 'Sucursal Principal';
    const branchName = (branch || defaultBranch).trim();
    const permList = Array.isArray(permissions) ? permissions : [];

    // Attempt insert with all attributes
    let { data, error } = await supabase
      .from('admin_users')
      .insert({
        email: emailLower,
        name: name.trim(),
        dni: dniTrim || null,
        role: userRole,
        is_active: true,
        password_hash,
        branch: branchName,
        base_salary: numericSalary,
        permissions: permList,
        restaurant_id: targetRestId,
      })
      .select('id, email, name, dni, role, is_active, created_at, branch, base_salary, permissions')
      .single();

    // If cashier fails role check constraint or new columns don't exist yet:
    if (error) {
      // If role constraint failed with cashier, fallback role to staff
      let roleToUse = userRole;
      if (error.message.includes('admin_users_role_check') && userRole === 'cashier') {
        roleToUse = 'staff';
      }

      // Try basic insert without new columns
      const fallbackInsert = await supabase
        .from('admin_users')
        .insert({
          email: emailLower,
          name: name.trim(),
          dni: dniTrim || null,
          role: roleToUse,
          is_active: true,
          password_hash,
        })
        .select('id, email, name, dni, role, is_active, created_at')
        .single();

      if (fallbackInsert.error) {
        return NextResponse.json({ ok: false, error: 'Error al crear: ' + fallbackInsert.error.message }, { status: 500 });
      }

      data = {
        ...fallbackInsert.data,
        branch: branchName,
        base_salary: numericSalary,
        permissions: permList,
      };
    }

    memoryCache.invalidate('admin:staff:*');

    return NextResponse.json({ ok: true, data });
  } catch (err: any) {
    return NextResponse.json({ ok: false, error: err.message }, { status: 500 });
  }
}

