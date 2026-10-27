import { NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/server';
import { verifyAdminAuth, unauthorizedAdminResponse } from '@/lib/security/admin-auth';
import { checkRateLimit, rateLimitedResponse } from '@/lib/security/rate-limit';

const BUCKET = 'media';
const MAX_FILE_BYTES = 8 * 1024 * 1024; // 8 MB
const ALLOWED_MIME = /^(image\/(jpeg|png|webp|gif|avif)|video\/(mp4|webm))$/i;

async function ensureBucket(supabase: ReturnType<typeof createAdminClient>) {
  const { data: buckets } = await supabase.storage.listBuckets();
  if (!buckets?.find((b) => b.name === BUCKET)) {
    const { error } = await supabase.storage.createBucket(BUCKET, { public: true });
    if (error) throw new Error(`Error al crear bucket: ${error.message}`);
  }
}

export async function POST(req: Request) {
  try {
    const rl = checkRateLimit(req, { group: 'media:upload', limit: 30 });
    if (rl.limited) return rateLimitedResponse(rl.retryAfterSec);

    const auth = await verifyAdminAuth(req, { allowedRoles: ['owner', 'admin', 'superadmin'] });
    if (!auth.authorized) return unauthorizedAdminResponse(auth.error);

    const formData = await req.formData();
    const file = formData.get('file') as File | null;
    if (!file) return NextResponse.json({ error: 'No se envió ningún archivo' }, { status: 400 });
    if (file.size > MAX_FILE_BYTES) {
      return NextResponse.json({ error: 'El archivo supera el límite de 8 MB.' }, { status: 413 });
    }
    if (!ALLOWED_MIME.test(file.type || '')) {
      return NextResponse.json({ error: 'Tipo de archivo no permitido (solo imágenes o video).' }, { status: 415 });
    }

    const safeExt = (file.name.split('.').pop() || 'jpg').toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 8) || 'jpg';
    const filename = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${safeExt}`;

    const supabase = createAdminClient();
    await ensureBucket(supabase);

    const { error: uploadError } = await supabase.storage
      .from(BUCKET)
      .upload(filename, file, {
        upsert: true,
        contentType: file.type || 'image/webp',
        cacheControl: '31536000', // 1 año de caché para navegadores (evita re-descargas y ahorra Egress)
      });

    if (uploadError) return NextResponse.json({ error: uploadError.message }, { status: 500 });

    const { data: { publicUrl } } = supabase.storage
      .from(BUCKET)
      .getPublicUrl(filename);

    return NextResponse.json({ url: publicUrl });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Error interno' }, { status: 500 });
  }
}
