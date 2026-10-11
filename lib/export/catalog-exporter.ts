import ExcelJS from 'exceljs';
import JSZip from 'jszip';

export type ExportImageMode = 'url_only' | 'embedded' | 'zip_package';

export interface ProductExportItem {
  id?: string;
  title: string;
  price: number | string;
  category_name?: string | null;
  description?: string | null;
  sku?: string | null;
  stock?: number | null;
  is_active?: boolean | null;
  cost_price?: number | string | null;
  send_to_kitchen?: boolean | null;
  image?: string | null;
  [key: string]: any;
}

export interface ExportProgress {
  current: number;
  total: number;
  statusText: string;
}

/**
 * Descarga una imagen y retorna su ArrayBuffer y extensión para incrustar en Excel o ZIP
 */
async function fetchImageBuffer(url: string): Promise<{ buffer: ArrayBuffer; extension: 'jpeg' | 'png' | 'gif' } | null> {
  if (!url || typeof url !== 'string' || !url.trim()) return null;
  const cleanUrl = url.trim();

  try {
    // 1. Data URLs en base64
    if (cleanUrl.startsWith('data:image/')) {
      const parts = cleanUrl.split(',');
      if (parts.length < 2) return null;
      const mime = cleanUrl.substring(cleanUrl.indexOf(':') + 1, cleanUrl.indexOf(';'));
      const ext: 'jpeg' | 'png' | 'gif' = mime.includes('png') ? 'png' : mime.includes('gif') ? 'gif' : 'jpeg';
      const binaryString = atob(parts[1]);
      const len = binaryString.length;
      const bytes = new Uint8Array(len);
      for (let i = 0; i < len; i++) {
        bytes[i] = binaryString.charCodeAt(i);
      }
      return { buffer: bytes.buffer, extension: ext };
    }

    // 2. URLs remotas o relativas
    let targetUrl = cleanUrl;
    if (cleanUrl.startsWith('/')) {
      if (typeof window !== 'undefined') {
        targetUrl = window.location.origin + cleanUrl;
      }
    }

    // Intentar primero directamente; si CORS falla, recurrir al proxy interno
    let response: Response;
    try {
      response = await fetch(targetUrl, { mode: 'cors' });
      if (!response.ok) throw new Error('Fetch directo falló');
    } catch {
      const proxyUrl = `/api/admin/media/proxy?url=${encodeURIComponent(targetUrl)}`;
      response = await fetch(proxyUrl);
    }

    if (!response.ok) return null;

    const contentType = response.headers.get('content-type') || '';
    const buffer = await response.arrayBuffer();
    if (buffer.byteLength === 0) return null;

    let ext: 'jpeg' | 'png' | 'gif' = 'jpeg';
    if (contentType.includes('png') || targetUrl.toLowerCase().endsWith('.png')) {
      ext = 'png';
    } else if (contentType.includes('gif') || targetUrl.toLowerCase().endsWith('.gif')) {
      ext = 'gif';
    }

    return { buffer, extension: ext };
  } catch (err) {
    console.warn(`[CatalogExporter] No se pudo descargar la imagen ${url}:`, err);
    return null;
  }
}

/**
 * Dispara la descarga de un Blob en el navegador
 */
function triggerBrowserDownload(blob: Blob, filename: string) {
  const downloadUrl = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = downloadUrl;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(downloadUrl), 1000);
}

/**
 * Sanitiza un texto para usarlo como nombre de archivo
 */
function sanitizeFilename(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9_-]/g, '_')
    .replace(/_+/g, '_')
    .substring(0, 50);
}

/**
 * Exportar productos a Excel (Modo 1: Solo URLs - Ligero y Rápido)
 */
export async function exportCatalogWithUrls(
  products: ProductExportItem[],
  baseFilename: string = 'catalogo_productos'
) {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'Komi Sistema Gastronómico';
  workbook.created = new Date();

  const worksheet = workbook.addWorksheet('Productos', {
    views: [{ state: 'frozen', ySplit: 1 }],
  });

  worksheet.columns = [
    { header: 'Nombre', key: 'title', width: 32 },
    { header: 'Precio (S/)', key: 'price', width: 14 },
    { header: 'Categoría', key: 'category', width: 22 },
    { header: 'Descripción', key: 'description', width: 35 },
    { header: 'SKU', key: 'sku', width: 16 },
    { header: 'Stock', key: 'stock', width: 12 },
    { header: 'Estado', key: 'status', width: 12 },
    { header: 'Precio Costo (S/)', key: 'cost_price', width: 16 },
    { header: 'Enviar a Cocina', key: 'kitchen', width: 16 },
    { header: 'Apto Delivery', key: 'delivery', width: 15 },
    { header: 'Imagen', key: 'image', width: 45 },
  ];

  // Estilo de la fila de cabecera
  const headerRow = worksheet.getRow(1);
  headerRow.height = 28;
  headerRow.eachCell((cell) => {
    cell.font = { bold: true, color: { argb: 'FFFFFFFF' }, size: 11 };
    cell.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: 'FFEA580C' }, // Naranja corporativo
    };
    cell.alignment = { vertical: 'middle', horizontal: 'center' };
  });

  products.forEach((p) => {
    worksheet.addRow({
      title: p.title,
      price: Number(p.price) || 0,
      category: p.category_name || 'General',
      description: p.description || '',
      sku: p.sku || '',
      stock: p.stock ?? 25,
      status: p.is_active !== false ? 'Activo' : 'Inactivo',
      cost_price: Number(p.cost_price) || 0,
      kitchen: p.send_to_kitchen !== false ? 'Sí' : 'No',
      delivery: p.available_for_delivery !== false ? 'Sí' : 'No (Solo Local)',
      image: p.image || '',
    });
  });

  const buffer = await workbook.xlsx.writeBuffer();
  const blob = new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  triggerBrowserDownload(blob, `${baseFilename}.xlsx`);
}

/**
 * Exportar productos a Excel (Modo 2: Imágenes Embebidas Visualmente en Celdas)
 */
export async function exportCatalogWithEmbeddedImages(
  products: ProductExportItem[],
  baseFilename: string = 'catalogo_productos_visual',
  onProgress?: (progress: ExportProgress) => void
) {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'Komi Sistema Gastronómico';
  workbook.created = new Date();

  const worksheet = workbook.addWorksheet('Productos', {
    views: [{ state: 'frozen', ySplit: 1 }],
  });

  worksheet.columns = [
    { header: 'Foto', key: 'photo', width: 15 },
    { header: 'Nombre', key: 'title', width: 32 },
    { header: 'Precio (S/)', key: 'price', width: 14 },
    { header: 'Categoría', key: 'category', width: 22 },
    { header: 'Descripción', key: 'description', width: 35 },
    { header: 'SKU', key: 'sku', width: 16 },
    { header: 'Stock', key: 'stock', width: 12 },
    { header: 'Estado', key: 'status', width: 12 },
    { header: 'Precio Costo (S/)', key: 'cost_price', width: 16 },
    { header: 'Enviar a Cocina', key: 'kitchen', width: 16 },
    { header: 'Apto Delivery', key: 'delivery', width: 15 },
    { header: 'Imagen', key: 'image_url', width: 45 },
  ];

  const headerRow = worksheet.getRow(1);
  headerRow.height = 30;
  headerRow.eachCell((cell) => {
    cell.font = { bold: true, color: { argb: 'FFFFFFFF' }, size: 11 };
    cell.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: 'FFEA580C' },
    };
    cell.alignment = { vertical: 'middle', horizontal: 'center' };
  });

  const total = products.length;

  for (let i = 0; i < total; i++) {
    const p = products[i];
    const rowIndex = i + 2; // Fila 1 es cabecera

    if (onProgress) {
      onProgress({
        current: i + 1,
        total,
        statusText: `Incrustando foto ${i + 1} de ${total}: ${p.title}`,
      });
    }

    const row = worksheet.addRow({
      photo: '',
      title: p.title,
      price: Number(p.price) || 0,
      category: p.category_name || 'General',
      description: p.description || '',
      sku: p.sku || '',
      stock: p.stock ?? 25,
      status: p.is_active !== false ? 'Activo' : 'Inactivo',
      cost_price: Number(p.cost_price) || 0,
      kitchen: p.send_to_kitchen !== false ? 'Sí' : 'No',
      delivery: p.available_for_delivery !== false ? 'Sí' : 'No (Solo Local)',
      image_url: p.image || '',
    });

    row.height = 54; // Altura para que la miniatura se vea nítida
    row.alignment = { vertical: 'middle' };

    // Si tiene imagen, descargarla e incrustarla
    if (p.image) {
      const imgData = await fetchImageBuffer(p.image);
      if (imgData) {
        try {
          const imageId = workbook.addImage({
            buffer: imgData.buffer,
            extension: imgData.extension,
          });

          worksheet.addImage(imageId, {
            tl: { col: 0.15, row: rowIndex - 0.9 },
            ext: { width: 50, height: 50 },
            editAs: 'oneCell',
          });
        } catch (imgErr) {
          console.warn(`Error al incrustar imagen para ${p.title}:`, imgErr);
        }
      }
    }
  }

  if (onProgress) {
    onProgress({ current: total, total, statusText: 'Generando archivo Excel...' });
  }

  const buffer = await workbook.xlsx.writeBuffer();
  const blob = new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  triggerBrowserDownload(blob, `${baseFilename}.xlsx`);
}

/**
 * Exportar Paquete Completo ZIP (Excel + Carpeta con todas las imágenes descargadas)
 */
export async function exportCatalogZipPackage(
  products: ProductExportItem[],
  baseFilename: string = 'catalogo_completo_con_fotos',
  onProgress?: (progress: ExportProgress) => void
) {
  const total = products.length;
  const zip = new JSZip();

  // 1. Generar primero el archivo Excel
  if (onProgress) {
    onProgress({ current: 0, total, statusText: 'Generando hoja de cálculo Excel...' });
  }

  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'Komi Sistema Gastronómico';
  workbook.created = new Date();
  const worksheet = workbook.addWorksheet('Productos', {
    views: [{ state: 'frozen', ySplit: 1 }],
  });

  worksheet.columns = [
    { header: 'Nombre', key: 'title', width: 32 },
    { header: 'Precio (S/)', key: 'price', width: 14 },
    { header: 'Categoría', key: 'category', width: 22 },
    { header: 'Descripción', key: 'description', width: 35 },
    { header: 'SKU', key: 'sku', width: 16 },
    { header: 'Stock', key: 'stock', width: 12 },
    { header: 'Estado', key: 'status', width: 12 },
    { header: 'Precio Costo (S/)', key: 'cost_price', width: 16 },
    { header: 'Enviar a Cocina', key: 'kitchen', width: 16 },
    { header: 'Archivo Foto en Carpeta', key: 'local_photo', width: 32 },
    { header: 'Enlace Web Original', key: 'image_url', width: 35 },
  ];

  const headerRow = worksheet.getRow(1);
  headerRow.height = 28;
  headerRow.eachCell((cell) => {
    cell.font = { bold: true, color: { argb: 'FFFFFFFF' }, size: 11 };
    cell.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: 'FFEA580C' },
    };
    cell.alignment = { vertical: 'middle', horizontal: 'center' };
  });

  const imgFolder = zip.folder('fotos_productos');

  for (let i = 0; i < total; i++) {
    const p = products[i];
    let localPhotoFilename = '';

    if (onProgress) {
      onProgress({
        current: i + 1,
        total,
        statusText: `Descargando imagen ${i + 1} de ${total}: ${p.title}`,
      });
    }

    if (p.image && imgFolder) {
      const imgData = await fetchImageBuffer(p.image);
      if (imgData) {
        const safeSku = p.sku ? sanitizeFilename(p.sku) : '';
        const safeTitle = sanitizeFilename(p.title);
        const fileExt = imgData.extension === 'png' ? 'png' : imgData.extension === 'gif' ? 'gif' : 'jpg';
        localPhotoFilename = `${safeSku ? safeSku + '_' : ''}${safeTitle}.${fileExt}`;
        imgFolder.file(localPhotoFilename, imgData.buffer);
      }
    }

    worksheet.addRow({
      title: p.title,
      price: Number(p.price) || 0,
      category: p.category_name || 'General',
      description: p.description || '',
      sku: p.sku || '',
      stock: p.stock ?? 25,
      status: p.is_active !== false ? 'Activo' : 'Inactivo',
      cost_price: Number(p.cost_price) || 0,
      kitchen: p.send_to_kitchen !== false ? 'Sí' : 'No',
      local_photo: localPhotoFilename ? `fotos_productos/${localPhotoFilename}` : 'Sin foto',
      image_url: p.image || '',
    });
  }

  // Guardar Excel en el ZIP
  const excelBuffer = await workbook.xlsx.writeBuffer();
  zip.file(`${baseFilename}.xlsx`, excelBuffer);

  if (onProgress) {
    onProgress({ current: total, total, statusText: 'Empaquetando archivo ZIP...' });
  }

  const zipBlob = await zip.generateAsync({
    type: 'blob',
    compression: 'DEFLATE',
    compressionOptions: { level: 6 },
  });

  triggerBrowserDownload(zipBlob, `${baseFilename}.zip`);
}
