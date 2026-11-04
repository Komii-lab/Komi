import { NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/server';
import { rateLimit } from '@/lib/rate-limit';
import { generateSecureToken } from '@/lib/security/token';
import bcrypt from 'bcryptjs';

export async function POST(req: Request) {
  try {
    const ip = req.headers.get('x-forwarded-for') || 'unknown';
    const { allowed, remaining } = rateLimit(`login:${ip}`, 5, 60000);
    if (!allowed) {
      return NextResponse.json(
        { ok: false, error: `Demasiados intentos. Intenta en ${Math.ceil(remaining / 1000)} segundos` },
        { status: 429 }
      );
    }

    const { dni, email, password } = await req.json();
    const query = (dni || email || "").trim();
    if (!query) {
      return NextResponse.json({ ok: false, error: 'DNI o email requerido' });
    }
    if (!password) {
      return NextResponse.json({ ok: false, error: 'Contraseña requerida' });
    }

    const supabase = createAdminClient();

    let { data, error } = await supabase
      .from('admin_users')
      .select('id, email, name, dni, role, password_hash, permissions, restaurant_id, branch')
      .eq('dni', query)
      .eq('is_active', true)
      .maybeSingle();

    if (!data && !error) {
      const res = await supabase
        .from('admin_users')
        .select('id, email, name, dni, role, password_hash, permissions, restaurant_id, branch')
        .eq('email', query.toLowerCase())
        .eq('is_active', true)
        .maybeSingle();
      data = res.data;
      error = res.error;
    }

    if (!data && !error) {
      const res = await supabase
        .from('admin_users')
        .select('id, email, name, dni, role, password_hash, permissions, restaurant_id, branch')
        .eq('name', query)
        .eq('is_active', true)
        .maybeSingle();
      data = res.data;
      error = res.error;
    }

    if (error) {
      console.error('Error buscando usuario:', error);
      return NextResponse.json({ ok: false, error: 'Error de base de datos' });
    }

    if (!data) {
      return NextResponse.json({ ok: false, admin_exists: false, error: 'Usuario no encontrado' });
    }

    let valid = false;
    if (data.password_hash) {
      try {
        valid = await bcrypt.compare(password, data.password_hash);
      } catch {}
    }
    if (!valid) {
      return NextResponse.json({ ok: false, error: 'Contraseña incorrecta' });
    }

    const isSuper = data.role === 'superadmin' || 
                    data.email?.toLowerCase() === 'superadmin@komi.app' ||
                    data.email?.toLowerCase() === 'marlonpecho264@gmail.com';

    const userRole = isSuper ? 'superadmin' : data.role;
    const targetAccountId = (data as any).restaurant_id || '383d5fba-ff21-49f7-9736-0c86a383bdab';

    let restName = '';
    let restSlug = '';
    const lookupId = data.restaurant_id || (isSuper ? '383d5fba-ff21-49f7-9736-0c86a383bdab' : null);
    if (lookupId) {
      const { data: restData } = await supabase
        .from('restaurants')
        .select('name, slug')
        .eq('id', lookupId)
        .maybeSingle();
      if (restData) {
        restName = restData.name || '';
        restSlug = restData.slug || '';
      }
    }

    const branchName = (data as any).branch || restName || 'Sucursal Principal';

    const secureToken = generateSecureToken({
      uid: data.id,
      email: data.email,
      name: data.name,
      role: userRole,
      isSuperAdmin: isSuper,
      accountId: targetAccountId,
      tenantId: targetAccountId,
      restaurantId: targetAccountId,
      storeSlug: restSlug,
      restaurantName: restName,
      branch: branchName,
    }, 86400);

    const response = NextResponse.json({
      ok: true,
      admin: true,
      token: secureToken,
      user: { 
        uid: data.id, 
        email: data.email, 
        name: data.name, 
        dni: data.dni, 
        role: userRole,
        isSuperAdmin: isSuper,
        accountId: targetAccountId,
        tenantId: targetAccountId,
        restaurantId: targetAccountId,
        storeSlug: restSlug,
        restaurantName: restName,
        branch: branchName,
        permissions: data.permissions || [],
      },
    });

    // Sesión de usuario firmada criptográficamente
    response.cookies.set('session', secureToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/',
      maxAge: 60 * 60 * 24, // 24 horas
    });

    if (restSlug) {
      response.cookies.set('active_store_slug', restSlug, {
        path: '/',
        maxAge: 60 * 60 * 24,
      });
    }
    if (targetAccountId) {
      response.cookies.set('active_account_id', targetAccountId, {
        path: '/',
        maxAge: 60 * 60 * 24,
      });
    }

    // Token blindado de SuperAdmin (HttpOnly + SameSite Strict contra robo de sesión)
    if (isSuper) {
      response.cookies.set('superadmin_token', secureToken, {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'strict',
        path: '/',
        maxAge: 60 * 60 * 24,
      });
    }

    return response;
  } catch (err: any) {
    console.error('Error en login:', err);
    return NextResponse.json({ ok: false, error: err.message });
  }
}
