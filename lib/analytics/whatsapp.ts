import { pushEvent } from '@/lib/analytics';

const WHATSAPP_URL_REGEX = /wa\.me|api\.whatsapp\.com|whatsapp:\/\//i;

let lastSignature = '';
let lastAt = 0;

/** Detecta si una URL pertenece a WhatsApp. */
export function isWhatsAppUrl(url?: string | null): boolean {
  if (!url) return false;
  return WHATSAPP_URL_REGEX.test(url);
}

/**
 * Registra un clic en cualquier botón/enlace de WhatsApp.
 * - Envía el evento al dataLayer (GTM) como hasta ahora.
 * - Lo persiste en Supabase para que el APK del Super Admin notifique.
 *
 * Es seguro contra SSR y nunca bloquea ni rompe la navegación del usuario.
 */
export function trackWhatsAppClick(
  source = 'link',
  metadata: Record<string, unknown> = {}
): void {
  if (typeof window === 'undefined') return;

  const pagePath = window.location.pathname.slice(0, 300);
  const href = typeof metadata.href === 'string' ? metadata.href.slice(0, 300) : '';
  const signature = `${source}|${pagePath}|${href}`;
  const now = Date.now();

  // Evita duplicados cuando el clic dispara tanto el listener global como window.open.
  if (signature === lastSignature && now - lastAt < 1500) return;
  lastSignature = signature;
  lastAt = now;

  try {
    pushEvent('contact_click', {
      channel: 'whatsapp',
      location: source,
      page_path: pagePath,
    });
  } catch {
    /* La analítica nunca debe romper la interacción. */
  }

  const payload = JSON.stringify({
    eventType: 'whatsapp_click',
    pagePath,
    source: source.slice(0, 100),
    metadata,
  });

  try {
    // sendBeacon sobrevive a la navegación inmediata hacia WhatsApp.
    if (typeof navigator !== 'undefined' && typeof navigator.sendBeacon === 'function') {
      const blob = new Blob([payload], { type: 'application/json' });
      const sent = navigator.sendBeacon('/api/saas/events', blob);
      if (sent) return;
    }
  } catch {
    /* Fallback a fetch */
  }

  try {
    void fetch('/api/saas/events', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: payload,
      keepalive: true,
    }).catch(() => {});
  } catch {
    /* Ignorar errores de red: el clic debe continuar. */
  }
}
