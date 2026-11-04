import { NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/server';
import { guardPublicRateLimit } from '@/lib/security/api-guard';

const ALLOWED_EVENTS = new Set([
  'whatsapp_click',
]);

function cleanText(value: unknown, maxLength: number): string {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, maxLength);
}

function safeMetadata(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return {};

  const result: Record<string, unknown> = {};
  for (const [key, rawValue] of Object.entries(value as Record<string, unknown>).slice(0, 8)) {
    const safeKey = cleanText(key, 40);
    if (!safeKey) continue;

    if (typeof rawValue === 'string') {
      result[safeKey] = rawValue.trim().slice(0, 300);
    } else if (typeof rawValue === 'number' || typeof rawValue === 'boolean') {
      result[safeKey] = rawValue;
    }
  }
  return result;
}

/**
 * Registro público de eventos de actividad de la web (marketing, catálogo, delivery, etc.).
 * El APK del Super Admin consulta esta tabla para enviar notificaciones.
 */
export async function POST(request: Request) {
  try {
    const limited = guardPublicRateLimit(request, 'public:saas-events', 40);
    if (limited) return limited;

    const body: unknown = await request.json().catch(() => null);
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      return NextResponse.json({ ok: false, error: 'Payload inválido' }, { status: 400 });
    }

    const payload = body as Record<string, unknown>;
    const eventType = cleanText(payload.eventType, 60);
    if (!ALLOWED_EVENTS.has(eventType)) {
      return NextResponse.json({ ok: false, error: 'Tipo de evento no permitido' }, { status: 400 });
    }

    // Evita guardar URLs completas con datos sensibles: solo la ruta y el origen.
    const pagePath = cleanText(payload.pagePath, 300);
    const source = cleanText(payload.source, 100);

    const supabase = createAdminClient();
    const { error } = await supabase.from('saas_activity_events').insert({
      event_type: eventType,
      page_path: pagePath || null,
      source: source || null,
      metadata: safeMetadata(payload.metadata),
    });

    if (error) {
      // No romper la experiencia del visitante si la migración aún no se ejecutó.
      console.warn('[SaaS Events] No se pudo registrar el evento:', error.message);
      return NextResponse.json({ ok: false, error: 'Evento no persistido' });
    }

    return NextResponse.json({ ok: true });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err ?? '');
    console.warn('[SaaS Events] Error registrando evento:', message);
    return NextResponse.json({ ok: false, error: 'Error interno' });
  }
}
