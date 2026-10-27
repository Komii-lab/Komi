/**
 * Utility to compress and optimize images client-side before uploading,
 * preventing Vercel HTTP 413 (Payload Too Large) errors.
 */

export interface CompressOptions {
  maxWidth?: number;
  maxHeight?: number;
  quality?: number;
  format?: 'image/webp' | 'image/jpeg' | 'image/png';
}

export async function compressImageFile(file: File, options?: CompressOptions): Promise<File> {
  // If not an image or running on server, return original
  if (typeof window === 'undefined' || !file.type.startsWith('image/')) {
    return file;
  }

  // Do not compress SVG or GIF (animation loss / vector)
  if (file.type === 'image/svg+xml' || file.type === 'image/gif') {
    return file;
  }

  // Dimensiones óptimas: 900px por defecto (perfecto para menús móviles y retina sin exceder peso).
  // Máximo permitido con override: 1280px (para banners panorámicos).
  const maxWidth = options?.maxWidth ? Math.min(options.maxWidth, 1280) : 900;
  const maxHeight = options?.maxHeight ? Math.min(options.maxHeight, 1280) : 900;
  // Calidad 0.78 en WebP genera imágenes ultraligeras (30-60 KB) visualmente indistinguibles del original.
  const quality = options?.quality ? Math.min(options.quality, 0.8) : 0.78;

  return new Promise((resolve) => {
    const img = document.createElement('img');
    const objectUrl = URL.createObjectURL(file);

    img.onload = () => {
      URL.revokeObjectURL(objectUrl);

      let { width, height } = img;

      // Calculate new dimensions preserving aspect ratio
      if (width > maxWidth || height > maxHeight) {
        if (width / height > maxWidth / maxHeight) {
          height = Math.round((height * maxWidth) / width);
          width = maxWidth;
        } else {
          width = Math.round((width * maxHeight) / height);
          height = maxHeight;
        }
      }

      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;

      const ctx = canvas.getContext('2d');
      if (!ctx) {
        return resolve(file);
      }

      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(img, 0, 0, width, height);

      // Usar WebP por defecto para máximo ahorro de Egress
      const targetFormat = options?.format || 'image/webp';

      canvas.toBlob(
        (blob) => {
          if (!blob) {
            // Fallback a JPEG si el navegador no soporta toBlob con WebP
            canvas.toBlob(
              (fallbackBlob) => {
                if (!fallbackBlob) return resolve(file);
                const safeName = file.name.replace(/\.[^.]+$/, '.jpg');
                resolve(
                  new File([fallbackBlob], safeName, {
                    type: 'image/jpeg',
                    lastModified: Date.now(),
                  })
                );
              },
              'image/jpeg',
              quality
            );
            return;
          }

          // Si el archivo comprimido resultó más pesado y las dimensiones no cambiaron, conservar original
          if (blob.size >= file.size && width === img.width && height === img.height) {
            return resolve(file);
          }

          const baseName = file.name.replace(/\.[^.]+$/, '');
          const extension = blob.type === 'image/webp' ? '.webp' : (blob.type === 'image/png' ? '.png' : '.jpg');
          const compressedFile = new File([blob], `${baseName}${extension}`, {
            type: blob.type || targetFormat,
            lastModified: Date.now(),
          });

          resolve(compressedFile);
        },
        targetFormat,
        quality
      );
    };

    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(file);
    };

    img.src = objectUrl;
  });
}

export async function uploadMediaFile(
  file: File,
  options?: CompressOptions
): Promise<string> {
  const processedFile = await compressImageFile(file, options);

  // Vercel limit is 4.5 MB. Con WebP difícilmente superará 500 KB, pero limitamos a 3 MB por seguridad.
  if (processedFile.size > 3 * 1024 * 1024) {
    throw new Error(
      `El archivo (${(processedFile.size / (1024 * 1024)).toFixed(1)} MB) excede el tamaño máximo permitido de 3 MB. Por favor elige una imagen más ligera o con menor resolución.`
    );
  }

  const fd = new FormData();
  fd.append('file', processedFile);

  const res = await fetch('/api/admin/media/upload', {
    method: 'POST',
    body: fd,
  });

  if (!res.ok) {
    if (res.status === 413) {
      throw new Error(
        'La imagen excede el límite de transferencia del servidor (4.5 MB). Por favor selecciona una imagen de menor resolución.'
      );
    }

    let errorMsg = 'Error al subir la imagen';
    try {
      const data = await res.json();
      if (data?.error) errorMsg = data.error;
    } catch {
      const text = await res.text().catch(() => '');
      if (text) errorMsg = `Error del servidor: ${text.slice(0, 100)}`;
    }
    throw new Error(errorMsg);
  }

  const json = await res.json().catch(() => null);
  if (!json?.url) {
    throw new Error(json?.error || 'No se recibió la URL de la imagen guardada');
  }

  return json.url;
}
