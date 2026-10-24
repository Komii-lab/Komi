import { NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/server';
import { EXAMPLE_ACCOUNTS } from '@/lib/services/superadmin.service';
import { verifyAdminAuth, unauthorizedAdminResponse } from '@/lib/security/admin-auth';
import { checkRateLimit, rateLimitedResponse } from '@/lib/security/rate-limit';

const RESERVED_SLUGS = [
  'admin',
  'super-admin',
  'api',
  't',
  'login',
  'register',
  'dashboard',
  'settings',
  'pos',
  'kds',
  'menu',
  'cart',
  'order',
  'orders',
  'auth',
  'public',
  'static',
  'assets',
  'komi',
  'app',
];

export async function GET(req: Request) {
  try {
    const rl = checkRateLimit(req, { group: 'store:check-slug', limit: 60 });
    if (rl.limited) return rateLimitedResponse(rl.retryAfterSec);

    const auth = await verifyAdminAuth(req, { allowedRoles: ['owner', 'admin', 'superadmin'] });
    if (!auth.authorized) return unauthorizedAdminResponse(auth.error);

    const { searchParams } = new URL(req.url);
    const rawSlug = searchParams.get('slug') || '';
    const currentTarget = (searchParams.get('restaurantId') || searchParams.get('currentSlug') || '').trim().toLowerCase();

    const cleanSlug = rawSlug
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9-_]/g, '')
      .slice(0, 30);

    if (!cleanSlug) {
      return NextResponse.json({
        ok: true,
        available: false,
        reason: 'empty',
        message: 'Ingresa un identificador para la URL',
      });
    }

    if (cleanSlug.length < 3) {
      return NextResponse.json({
        ok: true,
        available: false,
        reason: 'too_short',
        message: 'El enlace debe tener al menos 3 caracteres',
      });
    }

    if (RESERVED_SLUGS.includes(cleanSlug)) {
      return NextResponse.json({
        ok: true,
        available: false,
        reason: 'reserved',
        message: 'Este nombre es una ruta reservada del sistema',
      });
    }

    // Si es el slug actual del mismo restaurante, es válido y está disponible para él
    if (currentTarget && (cleanSlug === currentTarget)) {
      return NextResponse.json({
        ok: true,
        available: true,
        isCurrent: true,
        message: 'Tu enlace actual',
      });
    }

    const supabase = createAdminClient();

    // 1. Consultar base de datos restaurants
    const { data: existingRest } = await supabase
      .from('restaurants')
      .select('id, slug, name')
      .eq('slug', cleanSlug)
      .maybeSingle();

    if (existingRest) {
      if (currentTarget && (existingRest.id === currentTarget || existingRest.slug === currentTarget)) {
        return NextResponse.json({
          ok: true,
          available: true,
          isCurrent: true,
          message: 'Tu enlace actual',
        });
      }
      return NextResponse.json({
        ok: true,
        available: false,
        reason: 'taken',
        message: `Este enlace ya está en uso por "${existingRest.name}"`,
      });
    }

    // 2. Consultar cuentas demo
    const matchExample = EXAMPLE_ACCOUNTS.find((a) => a.slug === cleanSlug);
    if (matchExample) {
      if (currentTarget && (matchExample.id === currentTarget || matchExample.slug === currentTarget)) {
        return NextResponse.json({
          ok: true,
          available: true,
          isCurrent: true,
          message: 'Tu enlace actual',
        });
      }
      return NextResponse.json({
        ok: true,
        available: false,
        reason: 'taken',
        message: `Este enlace ya está registrado por "${matchExample.name}"`,
      });
    }

    // 3. Consultar si existe en site_settings como tienda activa de otro slug
    const { data: settingRest } = await supabase
      .from('site_settings')
      .select('key')
      .eq('key', `komi_store_settings_${cleanSlug}`)
      .maybeSingle();

    if (settingRest && (!currentTarget || cleanSlug !== currentTarget)) {
      return NextResponse.json({
        ok: true,
        available: false,
        reason: 'taken',
        message: 'Este enlace ya está reservado por otra tienda',
      });
    }

    return NextResponse.json({
      ok: true,
      available: true,
      message: '¡Enlace disponible!',
    });
  } catch (error: any) {
    console.error('Error comprobando disponibilidad de slug:', error);
    return NextResponse.json(
      { ok: false, error: error?.message || 'Error del servidor' },
      { status: 500 }
    );
  }
}
