// scripts/optimize-existing-media.mjs
import sharp from 'sharp';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseUrl || !serviceKey) {
  console.error('Error: Faltan variables NEXT_PUBLIC_SUPABASE_URL o SUPABASE_SERVICE_ROLE_KEY.');
  process.exit(1);
}

const headers = {
  apikey: serviceKey,
  Authorization: `Bearer ${serviceKey}`,
  'Content-Type': 'application/json',
};

async function fetchJson(endpoint, options = {}) {
  const res = await fetch(`${supabaseUrl}${endpoint}`, {
    ...options,
    headers: { ...headers, ...(options.headers || {}) },
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`HTTP ${res.status} en ${endpoint}: ${text}`);
  }
  return res.json();
}

// Reemplaza únicamente valores completos. Un replaceAll del nombre del archivo
// podía corromper referencias como "foto.jpg" dentro de "foto.jpg.webp".
function replaceExactStrings(value, oldUrl, newUrl, oldName, newName) {
  if (typeof value === 'string') {
    if (value === oldUrl) return newUrl;
    if (value === oldName) return newName;
    return value;
  }
  if (Array.isArray(value)) {
    return value.map((item) => replaceExactStrings(item, oldUrl, newUrl, oldName, newName));
  }
  if (value && typeof value === 'object') {
    const result = {};
    for (const [key, item] of Object.entries(value)) {
      result[key] = replaceExactStrings(item, oldUrl, newUrl, oldName, newName);
    }
    return result;
  }
  return value;
}

async function run() {
  console.log('🚀 Iniciando optimización de imágenes existentes en Supabase Storage...\n');

  // 1. Listar archivos del bucket 'media'
  const listRes = await fetch(`${supabaseUrl}/storage/v1/object/list/media`, {
    method: 'POST',
    headers,
    body: JSON.stringify({ prefix: '', limit: 100 }),
  });
  const files = await listRes.json();

  // Se consulta una sola vez, no una vez por imagen.
  const allSettings = await fetchJson(`/rest/v1/site_settings?select=key,value`);

  const toOptimize = files.filter((f) => {
    const size = f.metadata?.size || 0;
    const name = f.name.toLowerCase();
    const isImage = /\.(png|jpe?g)$/i.test(name);
    return isImage && size > 80 * 1024; // Más de 80 KB
  });

  console.log(`📦 Se encontraron ${toOptimize.length} imágenes pesadas para optimizar.\n`);

  let totalOriginalBytes = 0;
  let totalOptimizedBytes = 0;

  for (const file of toOptimize) {
    const oldName = file.name;
    const oldSize = file.metadata.size;
    totalOriginalBytes += oldSize;

    const baseName = oldName.replace(/\.[^.]+$/, '');
    const newName = `${baseName}.webp`;

    console.log(`⏳ Procesando ${oldName} (${Math.round(oldSize / 1024)} KB)...`);

    try {
      const existing = files.find((f) => f.name === newName);
      let newSize = existing?.metadata?.size || 0;

      if (existing) {
        totalOptimizedBytes += newSize;
        console.log(`  ⏭️ ${newName} ya existe (${Math.round(newSize / 1024)} KB); solo se actualizarán referencias.`);
      } else {
        // Descargar imagen original
        const downloadRes = await fetch(`${supabaseUrl}/storage/v1/object/public/media/${oldName}`);
        if (!downloadRes.ok) {
          console.warn(`  ⚠️ No se pudo descargar ${oldName}`);
          continue;
        }
        const arrayBuffer = await downloadRes.arrayBuffer();
        const inputBuffer = Buffer.from(arrayBuffer);

        // Comprimir a WebP con Sharp (max 1000px, quality 80)
        const optimizedBuffer = await sharp(inputBuffer)
          .resize({ width: 1000, height: 1000, fit: 'inside', withoutEnlargement: true })
          .webp({ quality: 80 })
          .toBuffer();

        newSize = optimizedBuffer.length;
        totalOptimizedBytes += newSize;
        const reduction = Math.round((1 - newSize / oldSize) * 100);

        // Subir archivo optimizado a Supabase Storage con 1 año de caché
        const uploadRes = await fetch(`${supabaseUrl}/storage/v1/object/media/${newName}`, {
          method: 'POST',
          headers: {
            apikey: serviceKey,
            Authorization: `Bearer ${serviceKey}`,
            'Content-Type': 'image/webp',
            'cache-control': '31536000',
            'x-upsert': 'true',
          },
          body: optimizedBuffer,
        });

        if (!uploadRes.ok) {
          const errText = await uploadRes.text();
          console.error(`  ❌ Error subiendo ${newName}: ${errText}`);
          continue;
        }

        console.log(`  ✅ ${oldName} (${Math.round(oldSize / 1024)} KB) -> ${newName} (${Math.round(newSize / 1024)} KB) [-${reduction}%]`);
      }

      const oldUrl = `${supabaseUrl}/storage/v1/object/public/media/${oldName}`;
      const newUrl = `${supabaseUrl}/storage/v1/object/public/media/${newName}`;

      // 2. Actualizar referencias en base de datos
      // A) product_mappings
      const productsToUpdate = await fetchJson(
        `/rest/v1/product_mappings?image=eq.${encodeURIComponent(oldUrl)}&select=id,title`
      );
      if (productsToUpdate.length > 0) {
        for (const p of productsToUpdate) {
          await fetch(`${supabaseUrl}/rest/v1/product_mappings?id=eq.${p.id}`, {
            method: 'PATCH',
            headers,
            body: JSON.stringify({ image: newUrl }),
          });
          console.log(`     ↳ Actualizado producto: "${p.title}"`);
        }
      }

      // B) media table
      const mediaToUpdate = await fetchJson(
        `/rest/v1/media?url=eq.${encodeURIComponent(oldUrl)}&select=id,section`
      );
      if (mediaToUpdate.length > 0) {
        for (const m of mediaToUpdate) {
          await fetch(`${supabaseUrl}/rest/v1/media?id=eq.${m.id}`, {
            method: 'PATCH',
            headers,
            body: JSON.stringify({ url: newUrl }),
          });
          console.log(`     ↳ Actualizado item de media [${m.section}]`);
        }
      }

      // C) restaurants
      const restLogo = await fetchJson(
        `/rest/v1/restaurants?logo_url=eq.${encodeURIComponent(oldUrl)}&select=id,name`
      );
      for (const r of restLogo) {
        await fetch(`${supabaseUrl}/rest/v1/restaurants?id=eq.${r.id}`, {
          method: 'PATCH',
          headers,
          body: JSON.stringify({ logo_url: newUrl }),
        });
        console.log(`     ↳ Actualizado logo restaurante: "${r.name}"`);
      }

      const restBanner = await fetchJson(
        `/rest/v1/restaurants?banner_url=eq.${encodeURIComponent(oldUrl)}&select=id,name`
      );
      for (const r of restBanner) {
        await fetch(`${supabaseUrl}/rest/v1/restaurants?id=eq.${r.id}`, {
          method: 'PATCH',
          headers,
          body: JSON.stringify({ banner_url: newUrl }),
        });
        console.log(`     ↳ Actualizado banner restaurante: "${r.name}"`);
      }

      // D) site_settings (buscar dentro de los objetos JSON de configuración)
      for (const s of allSettings) {
        const replacedVal = replaceExactStrings(s.value, oldUrl, newUrl, oldName, newName);
        if (JSON.stringify(replacedVal) === JSON.stringify(s.value)) continue;

        await fetch(`${supabaseUrl}/rest/v1/site_settings?key=eq.${encodeURIComponent(s.key)}`, {
          method: 'PATCH',
          headers,
          body: JSON.stringify({ value: replacedVal }),
        });
        console.log(`     ↳ Actualizada configuración: "${s.key}"`);
      }
    } catch (e) {
      console.error(`  ❌ Error procesando ${oldName}:`, e.message);
    }
  }

  const savedMb = Math.round((totalOriginalBytes - totalOptimizedBytes) / 1024 / 1024 * 100) / 100;
  console.log('\n🎉 ¡Optimización de imágenes completada!');
  console.log(`📊 Tamaño original: ${Math.round(totalOriginalBytes / 1024)} KB (${(totalOriginalBytes / 1024 / 1024).toFixed(2)} MB)`);
  console.log(`📊 Tamaño optimizado: ${Math.round(totalOptimizedBytes / 1024)} KB (${(totalOptimizedBytes / 1024 / 1024).toFixed(2)} MB)`);
  console.log(`💾 Ahorro total: ${savedMb} MB (${Math.round((1 - totalOptimizedBytes / totalOriginalBytes) * 100)}% de reducción)`);
}

run().catch(console.error);
