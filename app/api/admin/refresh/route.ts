import { NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/server';
import { rateLimit } from '@/lib/rate-limit';
import { generateSecureToken, verifySecureToken } from '@/lib/security/token';

const DEFAULT_RESTAURANT_ID = '383d5fba-ff21-49f7-9736-0c86a383bdab';
const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const ACCESS_TTL_SECONDS = 604800; // 7 días
const REFRESH_TTL_SECONDS = 2592000; // 30 días

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization, x-forwarded-for',
};

interface AdminUserRow {
  id: string;
  email: string | null;
  name: string | null;
  dni: string | null;
  role: string | null;
  permissions: unknown[] | null;
  restaurant_id: string | null;
  branch: string | null;
  is_active: boolean | null;
}

function extractCookieValue(cookieHeader: string, name: string): string {
  const match = cookieHeader.match(new RegExp(`(?:^|;\\s*)${name}=([^;]+)`));
  if (!match) return '';
  try {
    return decodeURIComponent(match[1].trim());
  } catch {
    return match[1].trim();
  }
}

export async function OPTIONS() {
  return new NextResponse(null, {
    status: 204,
    headers: corsHeaders,
  });
}

export async function POST(req: Request) {
  try {
    const ip = req.headers.get('x-forwarded-for') || 'unknown';
    const { allowed, remaining } = rateLimit(`refresh:${ip}`, 30, 60000);
    if (!allowed) {
      return NextResponse.json(
        { ok: false, error: `Demasiados intentos. Intenta en ${Math.max(1, Math.ceil(remaining / 1000))} segundos` },
        { status: 429, headers: corsHeaders }
      );
    }

    let bodyRefreshToken = '';
    try {
      const body = (await req.json()) as { refreshToken?: unknown } | null;
      if (body && typeof body.refreshToken === 'string') {
        bodyRefreshToken = body.refreshToken.trim();
      }
    } catch {
      // Cuerpo vacío o no JSON; continuar con Authorization o cookies
    }

    const authHeader = req.headers.get('authorization') || '';
    const bearerToken = authHeader.startsWith('Bearer ')
      ? authHeader.slice(7).trim()
      : '';

    const cookieHeader = req.headers.get('cookie') || '';
    const sessionCookie = extractCookieValue(cookieHeader, 'session');
    const superAdminCookie = extractCookieValue(cookieHeader, 'superadmin_token');

    const rawToken = bodyRefreshToken || bearerToken || sessionCookie || superAdminCookie;
    const payload = verifySecureToken(rawToken);

    if (!payload || (!payload.uid && !payload.email)) {
      return NextResponse.json(
        { ok: false, error: 'Sesión expirada. Inicia sesión nuevamente.' },
        { status: 401, headers: corsHeaders }
      );
    }

    const supabase = createAdminClient();
    const selectColumns = 'id, email, name, dni, role, permissions, restaurant_id, branch, is_active';

    let data: AdminUserRow | null = null;
    let error: { message: string } | null = null;

    if (payload.uid && UUID_REGEX.test(String(payload.uid))) {
      const res = await supabase
        .from('admin_users')
        .select(selectColumns)
        .eq('id', payload.uid)
        .maybeSingle();
      data = res.data as AdminUserRow | null;
      error = res.error;
    }

    if (!data && !error && payload.email) {
      const res = await supabase
        .from('admin_users')
        .select(selectColumns)
        .ilike('email', String(payload.email).trim())
        .maybeSingle();
      data = res.data as AdminUserRow | null;
      error = res.error;
    }

    if (error) {
      console.error('Error buscando usuario en refresh:', error);
      return NextResponse.json(
        { ok: false, error: 'Error de base de datos' },
        { status: 500, headers: corsHeaders }
      );
    }

    if (!data || data.is_active === false) {
      return NextResponse.json(
        { ok: false, error: 'Sesión expirada. Inicia sesión nuevamente.' },
        { status: 401, headers: corsHeaders }
      );
    }

    const superEmails = (process.env.SUPERADMIN_EMAILS || '')
      .split(',')
      .map((e) => e.trim().toLowerCase())
      .filter(Boolean);
    const isSuper =
      data.role === 'superadmin' ||
      superEmails.includes((data.email || '').toLowerCase());

    const userRole = isSuper ? 'superadmin' : (data.role || 'staff');
    const targetAccountId = isSuper
      ? (data.restaurant_id || '')
      : (data.restaurant_id || DEFAULT_RESTAURANT_ID);

    let restName = '';
    let restSlug = '';
    const lookupId = data.restaurant_id || (isSuper ? null : DEFAULT_RESTAURANT_ID);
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

    const branchName = isSuper ? 'Plataforma SaaS' : (data.branch || restName || 'Sucursal Principal');

    const tokenPayload = {
      uid: data.id,
      email: data.email || '',
      name: data.name || '',
      role: userRole,
      isSuperAdmin: isSuper,
      accountId: targetAccountId,
      tenantId: targetAccountId,
      restaurantId: targetAccountId,
      storeSlug: restSlug,
      restaurantName: restName,
      branch: branchName,
    };

    const secureToken = generateSecureToken(tokenPayload, ACCESS_TTL_SECONDS);
    const refreshToken = generateSecureToken(
      { ...tokenPayload, tokenType: 'refresh' },
      REFRESH_TTL_SECONDS
    );
    const expiresAt = Date.now() + ACCESS_TTL_SECONDS * 1000;

    const response = NextResponse.json(
      {
        ok: true,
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
      },
      { headers: corsHeaders }
    );

    response.cookies.set('session', secureToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/',
      maxAge: 60 * 60 * 24,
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
  } catch (err: unknown) {
    console.error('Error en refresh:', err);
    const message = err instanceof Error ? err.message : 'Error interno';
    return NextResponse.json({ ok: false, error: message }, { status: 500, headers: corsHeaders });
  }
}
