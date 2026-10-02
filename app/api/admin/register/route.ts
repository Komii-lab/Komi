import { NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/server';
import { rateLimit } from '@/lib/rate-limit';
import { memoryCache } from '@/lib/cache/memory-cache';
import { generateSecureToken } from '@/lib/security/token';
import bcrypt from 'bcryptjs';
import crypto from 'crypto';

const REGISTER_CODE = process.env.ADMIN_REGISTER_CODE || '693366';

const standardPermissions = [
  'pos.orders.create', 'pos.orders.checkout', 'pos.orders.cancel', 'pos.reports.view',
  'kds.view', 'kds.update_status', 'menu.manage', 'inventory.manage',
  'admin.metrics.view', 'admin.staff.manage', 'admin.settings.manage',
  'tab.dashboard', 'tab.orders', 'tab.mesas', 'tab.pos', 'tab.caja', 'tab.kds', 'tab.menu', 'tab.settings', 'tab.staff'
];

export async function POST(req: Request) {
  try {
    const ip = req.headers.get('x-forwarded-for') || 'unknown';
    const { allowed } = rateLimit(`register:${ip}`, 10, 60000);
    if (!allowed) {
      return NextResponse.json(
        { ok: false, error: 'Demasiados intentos. Intenta de nuevo en 1 minuto' },
        { status: 429 }
      );
    }

    const body = await req.json();
    const {
      name,
      email,
      dni,
      password,
      businessName,
      slug,
      phone,
      address,
      code,
      role
    } = body;

    // Validación básica común
    if (!name || !email || !password) {
      return NextResponse.json({ ok: false, error: 'Nombre, correo y contraseña son obligatorios' }, { status: 400 });
    }

    if (password.length < 6) {
      return NextResponse.json({ ok: false, error: 'La contraseña debe tener al menos 6 caracteres' }, { status: 400 });
    }

    const emailLower = email.toLowerCase().trim();
    const dniTrim = (dni || '').trim();
    const supabase = createAdminClient();

    // Comprobar si el correo ya existe
    const { data: existingUser } = await supabase
      .from('admin_users')
      .select('id, email')
      .eq('email', emailLower)
      .maybeSingle();

    if (existingUser) {
      return NextResponse.json({ ok: false, error: 'Este correo electrónico ya está registrado. Por favor inicia sesión.' }, { status: 400 });
    }

    // =========================================================================
    // CASO A: REGISTRO DE NUEVA CUENTA DE NEGOCIO (SaaS KOMI)
    // =========================================================================
    if (businessName || slug) {
      const finalBusinessName = (businessName || name || 'Mi Negocio').trim();
      const rawSlug = (slug || finalBusinessName)
        .toLowerCase()
        .trim()
        .replace(/[^a-z0-9]/g, '-')
        .replace(/-+/g, '-')
        .replace(/^-|-$/g, '')
        .slice(0, 30) || 'mi-restaurante';

      // Verificar si el slug ya existe, si es así añadir un sufijo
      let cleanSlug = rawSlug;
      const { data: existingRest } = await supabase
        .from('restaurants')
        .select('id, slug')
        .eq('slug', cleanSlug)
        .maybeSingle();

      if (existingRest) {
        cleanSlug = `${rawSlug}-${Math.floor(100 + Math.random() * 900)}`;
      }

      const finalAddress = (address || 'Lima, Perú').trim();
      const finalPhone = (phone || '').trim();
      const restaurantId = crypto.randomUUID();

      // 1. Crear Restaurante en Supabase
      const { error: restError } = await supabase
        .from('restaurants')
        .insert({
          id: restaurantId,
          name: finalBusinessName,
          slug: cleanSlug,
          phone: finalPhone,
          email: emailLower,
          address: finalAddress,
          domain: `${cleanSlug}.komi.app`,
          primary_color: '#f59e0b',
          plan: 'starter',
          status: 'active',
        });

      if (restError) {
        console.error('Error insertando restaurante en base de datos:', restError);
      }

      // 2. Crear Usuario Dueño (Owner)
      const password_hash = await bcrypt.hash(password, 10);
      const userId = crypto.randomUUID();

      const { data: newUser, error: userError } = await supabase
        .from('admin_users')
        .insert({
          id: userId,
          email: emailLower,
          name: name.trim(),
          dni: dniTrim || null,
          role: 'owner',
          restaurant_id: restaurantId,
          branch: 'Sucursal Principal',
          permissions: standardPermissions,
          is_active: true,
          password_hash,
        })
        .select('id, email, name, dni, role, restaurant_id, branch')
        .single();

      if (userError) {
        console.error('Error insertando usuario dueño:', userError);
        return NextResponse.json({ ok: false, error: 'Error al crear usuario: ' + userError.message }, { status: 500 });
      }

      // 3. Crear categorías iniciales y productos de muestra
      try {
        const catPlatosId = crypto.randomUUID();
        const catBebidasId = crypto.randomUUID();

        await supabase.from('categories').insert([
          {
            id: catPlatosId,
            name: 'Platos Principales',
            slug: `${cleanSlug}-platos`,
            restaurant_id: restaurantId,
            display_order: 1,
            menu_type: 'ambos',
            is_active: true,
          },
          {
            id: catBebidasId,
            name: 'Bebidas & Refrescos',
            slug: `${cleanSlug}-bebidas`,
            restaurant_id: restaurantId,
            display_order: 2,
            menu_type: 'ambos',
            is_active: true,
          },
        ]);

        await supabase.from('product_mappings').insert([
          {
            ventify_id: `${cleanSlug}-prod-1`,
            sku: `${cleanSlug.toUpperCase().slice(0, 3)}-001`,
            title: 'Plato Especial de la Casa',
            price: 25.00,
            cost_price: 12.00,
            description: 'Especialidad preparada con los mejores ingredientes frescos del día.',
            image: 'https://images.unsplash.com/photo-1544025162-d76694265947?w=600&auto=format&fit=crop&q=80',
            category_id: catPlatosId,
            restaurant_id: restaurantId,
            stock: 20,
            is_active: true,
            display_order: 1,
          },
          {
            ventify_id: `${cleanSlug}-prod-2`,
            sku: `${cleanSlug.toUpperCase().slice(0, 3)}-002`,
            title: 'Bebida Refrescante Natural 1 Lt',
            price: 10.00,
            cost_price: 4.00,
            description: 'Refresco natural preparado al momento con frutas frescas.',
            image: 'https://images.unsplash.com/photo-1551024709-8f23befc6f87?w=600&auto=format&fit=crop&q=80',
            category_id: catBebidasId,
            restaurant_id: restaurantId,
            stock: 50,
            is_active: true,
            display_order: 2,
          }
        ]);
      } catch (catProdErr) {
        console.warn('Advertencia sembrando productos iniciales:', catProdErr);
      }

      // 4. Crear ajustes iniciales para este restaurante en site_settings
      try {
        await supabase.from('site_settings').upsert([
          {
            key: `restaurant_settings_${cleanSlug}`,
            value: {
              name: finalBusinessName,
              ruc: dniTrim,
              description: `Bienvenido a ${finalBusinessName}. La mejor carta, platos y atención.`,
              address: finalAddress,
              phone: finalPhone,
              email: emailLower,
              website: `https://komi.pe/t/${cleanSlug}`,
              currency: 'PEN (S/)',
              language: 'Español',
              timeZone: 'America/Lima (UTC-5, Perú)',
              dateFormat: 'Dia/Mes/Año (dd/MM/yyyy)',
              slug: cleanSlug,
              ticket_footer: '¡GRACIAS POR SU PREFERENCIA! VUELVA PRONTO.',
              ticket_legal: 'Representación Impresa de la Boleta / Factura Electrónica',
            }
          },
          {
            key: `komi_store_settings_${cleanSlug}`,
            value: {
              name: finalBusinessName,
              slug: cleanSlug,
              whatsapp: finalPhone.replace(/\D/g, '') || '51999999999',
              address: finalAddress,
              description: `Catálogo oficial de ${finalBusinessName}. Haz tus pedidos por delivery o para llevar.`,
              deliveryCost: 5.0,
              allowDelivery: true,
              allowTakeaway: true,
              yapeNumber: finalPhone.replace(/\D/g, ''),
              yapeHolder: finalBusinessName,
              isOpen: true,
            }
          }
        ], { onConflict: 'key' });
      } catch (settingsErr) {
        console.warn('Error guardando ajustes iniciales de restaurante:', settingsErr);
      }

      // Invalidar cachés en memoria
      memoryCache.invalidate('tenant:*');
      memoryCache.invalidate('settings:*');
      memoryCache.invalidate('products:*');
      memoryCache.invalidate('categories:*');

      // 5. Generar Token y Cookie de Sesión
      const secureToken = generateSecureToken({
        uid: newUser.id,
        email: newUser.email,
        name: newUser.name,
        role: 'owner',
        isSuperAdmin: false,
        accountId: restaurantId,
        tenantId: restaurantId,
        restaurantId: restaurantId,
        storeSlug: cleanSlug,
        restaurantName: finalBusinessName,
        branch: 'Sucursal Principal',
      }, 86400);

      const response = NextResponse.json({
        ok: true,
        token: secureToken,
        user: {
          uid: newUser.id,
          email: newUser.email,
          name: newUser.name,
          dni: newUser.dni,
          role: 'owner',
          isSuperAdmin: false,
          accountId: restaurantId,
          tenantId: restaurantId,
          restaurantId: restaurantId,
          storeSlug: cleanSlug,
          restaurantName: finalBusinessName,
          branch: 'Sucursal Principal',
          permissions: standardPermissions,
        },
      });

      response.cookies.set('session', secureToken, {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'lax',
        path: '/',
        maxAge: 86400,
      });

      return response;
    }

    // =========================================================================
    // CASO B: REGISTRO INTERNO DE COLABORADOR CON CÓDIGO
    // =========================================================================
    if (!code || code !== REGISTER_CODE) {
      return NextResponse.json({ ok: false, error: 'Código de registro incorrecto' }, { status: 400 });
    }

    const userRole = ['staff', 'chef', 'owner'].includes(role) ? role : 'admin';
    const password_hash = await bcrypt.hash(password, 10);

    const { data, error } = await supabase
      .from('admin_users')
      .insert({
        email: emailLower,
        name: name.trim(),
        dni: dniTrim || null,
        role: userRole,
        is_active: true,
        password_hash,
      })
      .select('id, email, name, dni, role')
      .single();

    if (error) {
      return NextResponse.json({ ok: false, error: 'Error al registrar: ' + error.message }, { status: 500 });
    }

    return NextResponse.json({
      ok: true,
      user: { uid: data.id, email: data.email, name: data.name, dni: data.dni, role: data.role },
    });
  } catch (err: any) {
    console.error('Error en POST /api/admin/register:', err);
    return NextResponse.json({ ok: false, error: err.message || 'Error interno al procesar el registro' }, { status: 500 });
  }
}
