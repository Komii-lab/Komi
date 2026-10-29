/**
 * Helper universal de analítica y tracking desacoplado para Google Tag Manager (GTM).
 *
 * Los botones, formularios o enlaces nunca deben llamar a APIs de terceros directamente
 * (como fbq, ttq o gtag). Toda la interacción se registra en el dataLayer para que marketing
 * configure los disparadores y etiquetas dentro del panel de GTM.
 */

declare global {
  interface Window {
    dataLayer?: Array<Record<string, unknown>>;
  }
}

/**
 * Inserta un evento personalizado en el dataLayer de Google Tag Manager.
 * Seguro contra SSR (no ejecuta nada si typeof window === 'undefined').
 *
 * @param eventName Nombre del evento (ej: 'contact_click', 'select_plan', 'cookie_consent')
 * @param params Parámetros adicionales del evento (ej: { channel: 'whatsapp', location: 'hero' })
 */
export function pushEvent(eventName: string, params?: Record<string, unknown>): void {
  if (typeof window === 'undefined') return;

  window.dataLayer = window.dataLayer || [];
  window.dataLayer.push({
    event: eventName,
    ...params,
  });
}
