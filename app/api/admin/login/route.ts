import { NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/server';
import { rateLimit } from '@/lib/rate-limit';
import { generateSecureToken } from '@/lib/security/token';
import bcrypt from 'bcryptjs';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization, x-forwarded-for',
};

export async function OPTIONS() {
  return new NextResponse(null, {
    status: 204,
    headers: corsHeaders,
  });
}

export async function POST(req: Request) {
  try {
    const ip = req.headers.get('x-forwarded-for') || 'unknown';
    const { allowed, retryAfterMs } = rateLimit(`login:${ip}`, 10, 60000);
    if (!allowed) {
      return NextResponse.json(
        { ok: false, error: `Demasiados intentos. Intenta en ${Math.max(1, Math.ceil(retryAfterMs / 1000))} segundos` },
        { status: 429, headers: corsHeaders }
      );
    }

    const { dni, email, password } = await req.json();
    const query = (dni || email || "").trim();
    if (!query) {
      return NextResponse.json({ ok: false, error: 'DNI o email requerido' }, { headers: corsHeaders });
    }
    if (!password) {
      return NextResponse.json({ ok: false, error: 'Contraseña requerida' }, { headers: corsHeaders });
    }

    const supabase = createAdminClient();

    const selectFields = 'id, email, name, dni, role, password_hash, permissions, restaurant_id, branch';

    const lookupByField = async (column: 'dni' | 'email' | 'name', value: string) => {
      const res = await supabase
        .from('admin_users')
        .select(selectFields)
        .eq(column, value)
        .eq('is_active', true)
        .limit(10);
      return { rows: res.data || [], error: res.error };
    };

    let { rows: candidates, error } = await lookupByField('dni', query);

    if (!error && candidates.length === 0) {
      const res = await lookupByField('email', query.toLowerCase());
      candidates = res.rows;
      error = res.error;
    }

    if (!error && candidates.length === 0) {
      const res = await lookupByField('name', query);
      candidates = res.rows;
      error = res.error;
    }

    if (error) {
      console.error('Error buscando usuario:', error);
      return NextResponse.json({ ok: false, error: 'Error de base de datos' }, { headers: corsHeaders });
    }

    if (candidates.length === 0) {
      return NextResponse.json({ ok: false, admin_exists: false, error: 'Usuario no encontrado' }, { headers: corsHeaders });
    }

    let data: (typeof candidates)[number] | null = null;
    for (const candidate of candidates) {
      if (candidate.password_hash) {
        try {
          if (await bcrypt.compare(password, candidate.password_hash)) {
            data = candidate;
            break;
          }
        } catch {}
      }
    }
    if (!data) {
      return NextResponse.json({ ok: false, error: 'Contraseña incorrecta' }, { headers: corsHeaders });
    }

    const superEmails = (process.env.SUPERADMIN_EMAILS || '')
      .split(',')
      .map((e) => e.trim().toLowerCase())
      .filter(Boolean);
    const isSuper =
      data.role === 'superadmin' ||
      superEmails.includes((data.email || '').toLowerCase());

    const userRole = isSuper ? 'superadmin' : data.role;
    const targetAccountId = isSuper
      ? ((data as any).restaurant_id || '')
      : ((data as any).restaurant_id || '383d5fba-ff21-49f7-9736-0c86a383bdab');

    let restName = '';
    let restSlug = '';
    const lookupId = data.restaurant_id || (isSuper ? null : '383d5fba-ff21-49f7-9736-0c86a383bdab');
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

    const branchName = isSuper ? 'Plataforma SaaS' : ((data as any).branch || restName || 'Sucursal Principal');

    const tokenPayload = {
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
    };

    const secureToken = generateSecureToken(tokenPayload, 604800);
    const refreshToken = generateSecureToken({ ...tokenPayload, tokenType: 'refresh' }, 2592000);
    const expiresAt = Date.now() + 604800 * 1000;

    const response = NextResponse.json({
      ok: true,
      admin: true,
      token: secureToken,
      refreshToken,
      expiresAt,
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
    }, { headers: corsHeaders });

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
    return NextResponse.json({ ok: false, error: err.message }, { headers: corsHeaders });
  }
}
