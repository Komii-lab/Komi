import { NextResponse } from 'next/server';
import { superAdminService, SuperAdminValidationError } from '@/lib/services/superadmin.service';
import { verifySuperAdminAuth, unauthorizedResponse } from '@/lib/services/superadmin-auth';
import { memoryCache } from '@/lib/cache/memory-cache';
import { checkRateLimit, rateLimitedResponse } from '@/lib/security/rate-limit';

const corsHeaders = {
  'Cache-Control': 'no-store, no-cache, must-revalidate, proxy-revalidate',
  'Pragma': 'no-cache',
  'Expires': '0',
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization, x-superadmin-key, x-superadmin-token',
};

function withHeaders(res: NextResponse) {
  Object.entries(corsHeaders).forEach(([k, v]) => res.headers.set(k, v));
  return res;
}

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: corsHeaders });
}

export async function GET(req: Request) {
  try {
    const rl = checkRateLimit(req, { group: 'superadmin:heavy', limit: 60 });
    if (rl.limited) return withHeaders(rateLimitedResponse(rl.retryAfterSec));

    const auth = await verifySuperAdminAuth(req);
    if (!auth.authorized) {
      return withHeaders(unauthorizedResponse(auth.error));
    }

    const { searchParams } = new URL(req.url);
    if (searchParams.get('refresh') === 'true' || searchParams.has('t') || searchParams.has('_t')) {
      memoryCache.invalidate('superadmin:*');
    }

    const isLight = searchParams.get('light') === 'true';
    const accounts = isLight
      ? await superAdminService.getAccountsLight()
      : await superAdminService.getAccounts();

    return NextResponse.json({ ok: true, data: accounts }, { headers: corsHeaders });
  } catch (err: any) {
    return NextResponse.json({ ok: false, error: err?.message }, { status: 500, headers: corsHeaders });
  }
}

export async function POST(req: Request) {
  try {
    const auth = await verifySuperAdminAuth(req);
    if (!auth.authorized) return withHeaders(unauthorizedResponse(auth.error));

    const body = await req.json();
    if (!body.name || !body.slug || !body.ownerEmail || !body.ownerName) {
      return NextResponse.json(
        { ok: false, error: 'Nombre, slug, nombre del dueño y email son requeridos' },
        { status: 400, headers: corsHeaders }
      );
    }

    const account = await superAdminService.createAccount(body);
    return NextResponse.json({ ok: true, data: account }, { headers: corsHeaders });
  } catch (err: any) {
    const status = err instanceof SuperAdminValidationError ? err.statusCode : 500;
    const code = err instanceof SuperAdminValidationError ? err.code : undefined;
    return NextResponse.json({ ok: false, error: err?.message, ...(code ? { code } : {}) }, { status, headers: corsHeaders });
  }
}

export async function PUT(req: Request) {
  try {
    const auth = await verifySuperAdminAuth(req);
    if (!auth.authorized) return withHeaders(unauthorizedResponse(auth.error));

    const body = await req.json();
    if (!body.id) {
      return NextResponse.json({ ok: false, error: 'ID de cuenta requerido' }, { status: 400, headers: corsHeaders });
    }

    const updated = await superAdminService.updateAccount(body.id, body);
    if (!updated) {
      return NextResponse.json({ ok: false, error: 'Cuenta no encontrada' }, { status: 404, headers: corsHeaders });
    }

    return NextResponse.json({ ok: true, data: updated }, { headers: corsHeaders });
  } catch (err: any) {
    const status = err instanceof SuperAdminValidationError ? err.statusCode : 500;
    const code = err instanceof SuperAdminValidationError ? err.code : undefined;
    return NextResponse.json({ ok: false, error: err?.message, ...(code ? { code } : {}) }, { status, headers: corsHeaders });
  }
}

export async function DELETE(req: Request) {
  try {
    const auth = await verifySuperAdminAuth(req);
    if (!auth.authorized) return withHeaders(unauthorizedResponse(auth.error));

    const { searchParams } = new URL(req.url);
    const id = searchParams.get('id');
    if (!id) {
      return NextResponse.json({ ok: false, error: 'ID de cuenta requerido' }, { status: 400, headers: corsHeaders });
    }

    const ok = await superAdminService.deleteAccount(id);
    if (!ok) {
      return NextResponse.json(
        { ok: false, error: 'No se pudo eliminar la cuenta. Verifica dependencias o intenta nuevamente.' },
        { status: 400, headers: corsHeaders }
      );
    }
    return NextResponse.json({ ok: true }, { headers: corsHeaders });
  } catch (err: any) {
    return NextResponse.json({ ok: false, error: err?.message }, { status: 500, headers: corsHeaders });
  }
}
