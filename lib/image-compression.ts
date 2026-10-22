/**
 * Utility to compress and optimize images client-side before uploading,
 * preventing Vercel HTTP 413 (Payload Too Large) errors.
 */

export interface CompressOptions {
  maxWidth?: number;
  maxHeight?: number;
  quality?: number;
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

  const maxWidth = options?.maxWidth || 1600;
  const maxHeight = options?.maxHeight || 1600;
  const quality = options?.quality || 0.85;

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

      // Preserve PNG if transparency is needed, otherwise JPEG
      const outputType = file.type === 'image/png' ? 'image/png' : 'image/jpeg';

      canvas.toBlob(
        (blob) => {
          if (!blob) {
            return resolve(file);
          }

          // If compression resulted in larger file, keep original
          if (blob.size >= file.size && width === img.width && height === img.height) {
            return resolve(file);
          }

          const compressedFile = new File([blob], file.name, {
            type: blob.type || outputType,
            lastModified: Date.now(),
          });

          resolve(compressedFile);
        },
        outputType,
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

  // Vercel limit is 4.5 MB. Check limit at 4.2 MB for safety margin.
  if (processedFile.size > 4.2 * 1024 * 1024) {
    throw new Error(
      `El archivo (${(processedFile.size / (1024 * 1024)).toFixed(1)} MB) excede el tamaño máximo permitido de 4 MB. Por favor elige una imagen más ligera o con menor resolución.`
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
