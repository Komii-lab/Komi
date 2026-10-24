import { NextResponse } from 'next/server';
import { verifyAdminAuth, unauthorizedAdminResponse } from '@/lib/security/admin-auth';
import { isSafeRemoteUrl, safeRemoteFetch, guardPublicRateLimit } from '@/lib/security/api-guard';

export async function POST(req: Request) {
  try {
    const auth = await verifyAdminAuth(req, { allowedRoles: ['owner', 'admin', 'superadmin'] });
    if (!auth.authorized) return unauthorizedAdminResponse(auth.error);

    const limited = guardPublicRateLimit(req, 'media:extract', 30);
    if (limited) return limited;

    const { url } = await req.json();
    if (!url || typeof url !== 'string') {
      return NextResponse.json({ error: 'URL inválida' }, { status: 400 });
    }

    const cleanUrl = url.trim().slice(0, 2048);
    const safety = isSafeRemoteUrl(cleanUrl);
    if (!safety.safe) {
      return NextResponse.json({ error: safety.reason || 'URL no permitida' }, { status: 400 });
    }

    // Si ya es un enlace directo a archivo de imagen común
    const isDirectExtension = /\.(jpe?g|png|webp|gif|svg|avif)(\?.*)?$/i.test(cleanUrl);
    if (isDirectExtension) {
      return NextResponse.json({ imageUrl: cleanUrl, direct: true });
    }

    // Intentar resolver la página web para extraer la imagen principal (OpenGraph / Twitter / Img)
    const result = await safeRemoteFetch(cleanUrl, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,image/*;q=0.8,*/*;q=0.7',
      },
      signal: AbortSignal.timeout(8000),
    });
    if (!result.ok || !result.response) {
      return NextResponse.json({ error: result.reason || 'URL no permitida' }, { status: 400 });
    }
    const res = result.response;
    const finalUrl = result.finalUrl || cleanUrl;

    const contentType = res.headers.get('content-type') || '';
    if (contentType.startsWith('image/')) {
      return NextResponse.json({ imageUrl: finalUrl, direct: true });
    }

    const html = await res.text();

    // 1. Buscar en meta etiquetas de OpenGraph / Twitter Card
    const ogMatch =
      html.match(/<meta[^>]+(?:property|name)=["'](?:og:image|twitter:image|og:image:url)["'][^>]+content=["']([^"']+)["']/i) ||
      html.match(/<meta[^>]+content=["']([^"']+)["'][^>]+(?:property|name)=["'](?:og:image|twitter:image|og:image:url)["']/i);

    if (ogMatch && ogMatch[1]) {
      let imgUrl = ogMatch[1].trim();
      if (imgUrl.startsWith('//')) {
        imgUrl = 'https:' + imgUrl;
      } else if (imgUrl.startsWith('/')) {
        const parsed = new URL(finalUrl);
        imgUrl = parsed.origin + imgUrl;
      }
      return NextResponse.json({ imageUrl: imgUrl, extracted: true });
    }

    // 2. Buscar primera imagen significativa en la página
    const imgTagMatch = html.match(/<img[^>]+src=["']([^"']+\.(?:jpe?g|png|webp|avif))["']/i);
    if (imgTagMatch && imgTagMatch[1]) {
      let imgUrl = imgTagMatch[1].trim();
      if (imgUrl.startsWith('//')) {
        imgUrl = 'https:' + imgUrl;
      } else if (imgUrl.startsWith('/')) {
        const parsed = new URL(finalUrl);
        imgUrl = parsed.origin + imgUrl;
      }
      return NextResponse.json({ imageUrl: imgUrl, extracted: true });
    }

    return NextResponse.json({
      error: 'No se encontró una imagen en esa página. Asegúrate de copiar la "Dirección de la imagen" y no la "Dirección de enlace".',
      webpageDetected: true,
    }, { status: 422 });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Error al inspeccionar la URL' }, { status: 500 });
  }
}
