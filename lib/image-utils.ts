const OPTIMIZABLE_REMOTE_HOSTS = new Set([
  'firebasestorage.googleapis.com',
  'images.unsplash.com',
  'imgmedia.buenazo.pe',
]);

/**
 * Devuelve true solo para imágenes que Next/Vercel puede optimizar de forma
 * segura. Las URLs externas desconocidas y los data: URLs se dejan tal cual
 * para evitar errores del optimizador y cargas enormes dentro del HTML/JSON.
 */
export function shouldOptimizeImage(src?: string | null): boolean {
  if (!src) return true; // fallback local
  if (src.startsWith('/')) return true;
  if (src.startsWith('data:')) return false;

  try {
    const url = new URL(src);
    if (url.protocol !== 'https:') return false;
    if (url.hostname.endsWith('.supabase.co')) return true;
    return OPTIMIZABLE_REMOTE_HOSTS.has(url.hostname);
  } catch {
    return false;
  }
}

/**
 * Evita que una imagen inline (base64) o una URL gigantesca termine dentro de
 * una respuesta pública. El fallback debe ser un archivo local pequeño.
 */
export function safeImageSrc(src: unknown, fallback = '/menú.webp'): string {
  if (typeof src !== 'string') return fallback;
  const value = src.trim();
  if (!value || value.startsWith('data:') || value.length > 2048) return fallback;
  return value;
}
