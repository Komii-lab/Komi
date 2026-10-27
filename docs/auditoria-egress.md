# Auditoría de egress y capacidad para 50k–100k visitas/mes

**Fecha:** 27/10/2026  
**Objetivo:** verificar que la app pueda soportar entre 50,000 y 100,000 visitas mensuales sin saturar el egress de Supabase/Vercel.

---

## 1. Hallazgos críticos encontrados

| Problema | Impacto antes | Estado |
|---|---|---|
| Imágenes base64 dentro de `product_mappings.image` | `/api/products` de la cuenta `prueba-4` pesaba **~7.7 MB**; 59 productos tenían data URLs (~6.4 MB decodificados). | ✅ Migradas a Supabase Storage/WebP. Respuesta actual: **33.6 KB**. |
| Videos grandes en la landing | Hero + vertical + calculadora = **~11.6 MB** por visita si se cargaban todos. | ✅ Comprimidos a **~2.0 MB** en total y con carga diferida. |
| Video de login/register | `login.mp4` pesaba **8.0 MB**. | ✅ Comprimido a **190 KB** + poster WebP. |
| Imágenes pesadas en Storage | Bucket con originales PNG/JPEG de hasta 1.5 MB. | ✅ 14 imágenes optimizadas: **~15.9 MB → ~1.1 MB**. |
| Optimizador de imágenes abierto | `remotePatterns: https://**` permitía usar `/_next/image` como proxy externo arbitrario. | ✅ Lista cerrada de hosts confiables. |
| Caché de categorías | `KomiStorefront` enviaba `_t=${Date.now()}` y el API invalidaba toda la caché. | ✅ Eliminado; caché de 300 s. |
| Settings sin caché | Memoria TTL 0 para store/restaurant settings. | ✅ TTL 30 s + `s-maxage=30` para lecturas públicas. |
| Archivos estáticos sin caché explícita | Videos/imágenes se revalidaban más de lo necesario. | ✅ `Cache-Control` de 7 días en navegador / 30 días en CDN. |

---

## 2. Medición después de los cambios

### 2.1 Respuestas de API (Supabase → servidor → navegador)

| Endpoint | Tamaño actual |
|---|---:|
| `/api/products?slug=quebravazo` | 25.9 KB |
| `/api/products?slug=prueba-4` | 33.6 KB |
| `/api/categories?slug=quebravazo` | 2.9 KB |
| `settings` + `media` + `modules` de la tienda | ~3.7 KB |

**Total aproximado por visita de tienda:** ~32 KB de JSON.

A 100,000 visitas: **~3.2 GB/mes** de tráfico de API antes de caché. Con las cachés actuales (30–300 s), el consumo real de Supabase será menor.

### 2.2 Videos de la landing

| Archivo | Antes | Ahora |
|---|---:|---:|
| `Videohero.mp4` | 2.87 MB | 0.78 MB |
| `Videoherovertical.mp4` | 3.15 MB | 0.40 MB |
| `tiendaonline-desk.webm` | 3.44 MB | 0.84 MB |
| `tiendaonline-movil.webm` | 2.17 MB | 0.71 MB |
| `login.mp4` | 8.00 MB | 0.19 MB |

La landing usa `LazyVideo`: el video solo descarga su archivo cuando está cerca del viewport. El video de la calculadora además solo renderiza la vista activa (desktop o móvil), no ambas.

**Peor caso con scroll completo (desktop):** ~2.0 MB de video por visita.  
**100,000 visitas:** ~200 GB de egress de video.

### 2.3 Imágenes

- Las imágenes inline ya no se devuelven en JSON.
- Las imágenes de Supabase/Firebase/Unsplash se sirven vía `next/image` cuando el host es confiable.
- `minimumCacheTTL` de 1 año: Vercel no vuelve a pedir la misma imagen a Supabase/Firebase en cada visita.
- Las URLs externas desconocidas siguen usando `unoptimized` para no romper el catálogo ni abrir el optimizador a hosts arbitrarios.

---

## 3. Veredicto de capacidad

### Supabase

Con los cambios aplicados, el egress de Supabase queda dominado por JSON de APIs y por los pocos cache-misses de imágenes:

- **Supabase Pro (250 GB/mes):** holgado para 50k y 100k visitas.
- **Supabase Free (5 GB/mes):** 100k visitas puede seguir siendo ajustado por el tráfico de API/DB; se recomienda Pro para producción.

El riesgo anterior de 7.7 MB por respuesta de `prueba-4` ya no existe.

### Vercel

- **Vercel Pro (1 TB/mes):** los cálculos conservadores (videos + imágenes + JS/CSS) quedan en el orden de **350–500 GB/mes** para 100k visitas. Hay margen.
- **Vercel Hobby/Free (100 GB/mes):** 100k visitas con videos automáticos puede superar el límite. Si se usa Hobby, conviene desactivar autoplay o reducir aún más los videos.

> Los cálculos asumen que no todas las visitas hacen scroll completo ni cargan todos los videos. Aun en el peor caso de scroll completo, Vercel Pro tiene margen.

---

## 4. Scripts de mantenimiento

```bash
# Migrar cualquier imagen base64 nueva a Storage/WebP
npm run media:migrate-inline -- --dry-run
npm run media:migrate-inline

# Optimizar PNG/JPEG existentes del bucket media
npm run media:optimize
```

Ambos scripts son idempotentes: las imágenes ya migradas no se vuelven a subir; solo se actualizan referencias si hiciera falta.

---

## 5. Recomendaciones operativas

1. Subir imágenes siempre desde el panel (ya comprime a WebP en el cliente y en el servidor).
2. Evitar pegar imágenes base64 en campos de productos, banners o configuración.
3. Revisar mensualmente el uso de egress en Supabase y Vercel.
4. Si se esperan picos >100k visitas, considerar un plan de Vercel con más ancho de banda o servir videos desde un CDN de video.
