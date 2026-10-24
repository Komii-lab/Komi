import { NextResponse } from 'next/server';
import { verifyAdminAuth, unauthorizedAdminResponse } from '@/lib/security/admin-auth';
import { isSafeRemoteUrl, safeRemoteFetch, guardPublicRateLimit } from '@/lib/security/api-guard';

export async function GET(req: Request) {
  try {
    const auth = await verifyAdminAuth(req, { allowedRoles: ['owner', 'admin', 'superadmin'] });
    if (!auth.authorized) return unauthorizedAdminResponse(auth.error);

    const limited = guardPublicRateLimit(req, 'media:proxy', 60);
    if (limited) return limited;

    const { searchParams } = new URL(req.url);
    const targetUrl = (searchParams.get('url') || '').trim().slice(0, 2048);

    const safety = isSafeRemoteUrl(targetUrl);
    if (!safety.safe) {
      return NextResponse.json({ error: safety.reason || 'URL inválida' }, { status: 400 });
    }

    const result = await safeRemoteFetch(targetUrl, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
      },
      signal: AbortSignal.timeout(10000),
    });
    if (!result.ok || !result.response) {
      return NextResponse.json({ error: result.reason || 'Destino no permitido' }, { status: 400 });
    }
    const res = result.response;

    if (!res.ok) {
      return NextResponse.json({ error: 'No se pudo obtener la imagen remota' }, { status: res.status });
    }

    const contentType = res.headers.get('content-type') || '';
    if (!/^image\//i.test(contentType)) {
      return NextResponse.json({ error: 'El destino no es una imagen válida' }, { status: 415 });
    }
    const length = Number(res.headers.get('content-length') || 0);
    if (length > 8 * 1024 * 1024) {
      return NextResponse.json({ error: 'La imagen remota excede el tamaño permitido' }, { status: 413 });
    }

    const buffer = await res.arrayBuffer();
    if (buffer.byteLength > 8 * 1024 * 1024) {
      return NextResponse.json({ error: 'La imagen remota excede el tamaño permitido' }, { status: 413 });
    }

    return new NextResponse(buffer, {
      status: 200,
      headers: {
        'Content-Type': contentType,
        'Cache-Control': 'public, max-age=86400',
        'X-Content-Type-Options': 'nosniff',
      },
    });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Error al obtener la imagen' }, { status: 500 });
  }
}
