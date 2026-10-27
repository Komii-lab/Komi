// scripts/migrate-inline-images.mjs
//
// Migra imágenes base64 (data:image/...) que estén guardadas dentro de la base
// de datos hacia Supabase Storage como WebP optimizado. Una sola imagen inline
// puede hacer que /api/products responda varios MB y consuma egress de Supabase.
//
// Uso:
//   node --env-file=.env scripts/migrate-inline-images.mjs --dry-run
//   node --env-file=.env scripts/migrate-inline-images.mjs

import crypto from 'node:crypto';
import sharp from 'sharp';

const supabaseUrl = (process.env.NEXT_PUBLIC_SUPABASE_URL || '').replace(/\/$/, '');
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
const dryRun = process.argv.includes('--dry-run');
const bucket = 'media';

if (!supabaseUrl || !serviceKey) {
  console.error('Error: faltan NEXT_PUBLIC_SUPABASE_URL o SUPABASE_SERVICE_ROLE_KEY.');
  process.exit(1);
}

const baseHeaders = {
  apikey: serviceKey,
  Authorization: `Bearer ${serviceKey}`,
};
const jsonHeaders = {
  ...baseHeaders,
  'Content-Type': 'application/json',
};

const stats = {
  rowsInspected: 0,
  imagesFound: 0,
  uploaded: 0,
  rowsUpdated: 0,
  originalBytes: 0,
  optimizedBytes: 0,
};

async function rest(path, options = {}) {
  const res = await fetch(`${supabaseUrl}/rest/v1/${path}`, {
    ...options,
    headers: { ...jsonHeaders, ...(options.headers || {}) },
  });
  if (!res.ok) {
    throw new Error(`HTTP ${res.status} en ${path}: ${await res.text()}`);
  }
  if (res.status === 204) return null;
  const text = await res.text();
  return text ? JSON.parse(text) : null;
}

function parseDataUrl(value) {
  const match = /^data:(image\/[a-zA-Z0-9.+-]+);base64,([\s\S]+)$/.exec(value);
  if (!match) return null;
  try {
    return { mime: match[1], buffer: Buffer.from(match[2], 'base64') };
  } catch {
    return null;
  }
}

const uploadedCache = new Map();

async function uploadInlineImage(dataUrl) {
  if (uploadedCache.has(dataUrl)) return uploadedCache.get(dataUrl);

  const parsed = parseDataUrl(dataUrl);
  if (!parsed) return null;

  stats.imagesFound += 1;
  stats.originalBytes += parsed.buffer.length;

  const optimized = await sharp(parsed.buffer)
    .rotate()
    .resize({ width: 1000, height: 1000, fit: 'inside', withoutEnlargement: true })
    .webp({ quality: 80 })
    .toBuffer();

  stats.optimizedBytes += optimized.length;

  if (dryRun) {
    console.log(`  [dry-run] imagen inline ${(parsed.buffer.length / 1024).toFixed(1)} KB -> ${(optimized.length / 1024).toFixed(1)} KB`);
    return null;
  }

  const hash = crypto.createHash('sha256').update(optimized).digest('hex').slice(0, 24);
  const objectPath = `inline/${hash}.webp`;

  const uploadRes = await fetch(`${supabaseUrl}/storage/v1/object/${bucket}/${objectPath}`, {
    method: 'POST',
    headers: {
      ...baseHeaders,
      'Content-Type': 'image/webp',
      'cache-control': '31536000',
      'x-upsert': 'true',
    },
    body: optimized,
  });

  if (!uploadRes.ok) {
    throw new Error(`No se pudo subir ${objectPath}: ${uploadRes.status} ${await uploadRes.text()}`);
  }

  const url = `${supabaseUrl}/storage/v1/object/public/${bucket}/${objectPath}`;
  uploadedCache.set(dataUrl, url);
  stats.uploaded += 1;
  return url;
}

async function replaceInlineImages(value) {
  if (typeof value === 'string') {
    if (!value.startsWith('data:image/')) return value;
    return (await uploadInlineImage(value)) || value;
  }

  if (Array.isArray(value)) {
    const result = [];
    for (const item of value) result.push(await replaceInlineImages(item));
    return result;
  }

  if (value && typeof value === 'object') {
    const result = {};
    for (const [key, item] of Object.entries(value)) {
      result[key] = await replaceInlineImages(item);
    }
    return result;
  }

  return value;
}

async function patchRow(table, idColumn, id, payload) {
  if (dryRun) return;
  await rest(`${table}?${idColumn}=eq.${encodeURIComponent(id)}`, {
    method: 'PATCH',
    headers: { Prefer: 'return=minimal' },
    body: JSON.stringify(payload),
  });
  stats.rowsUpdated += 1;
}

async function migrateProductImages() {
  console.log('\n📦 product_mappings');
  const rows = await rest('product_mappings?select=id,title,image,extra_data&limit=100000');
  stats.rowsInspected += rows.length;

  for (const row of rows) {
    const image = await replaceInlineImages(row.image);
    const extraData = row.extra_data ? await replaceInlineImages(row.extra_data) : row.extra_data;
    const changed =
      image !== row.image ||
      JSON.stringify(extraData) !== JSON.stringify(row.extra_data);

    if (changed) {
      console.log(`  ↳ ${row.title || row.id}`);
      await patchRow('product_mappings', 'id', row.id, { image, extra_data: extraData });
    }
  }
}

async function migrateSiteSettings() {
  console.log('\n⚙️  site_settings');
  const rows = await rest('site_settings?select=key,value&limit=1000');
  stats.rowsInspected += rows.length;

  for (const row of rows) {
    const value = await replaceInlineImages(row.value);
    if (JSON.stringify(value) !== JSON.stringify(row.value)) {
      console.log(`  ↳ ${row.key}`);
      await patchRow('site_settings', 'key', row.key, { value });
    }
  }
}

async function migrateMedia() {
  console.log('\n🖼️  media');
  const rows = await rest('media?select=id,url,section&limit=1000');
  stats.rowsInspected += rows.length;

  for (const row of rows) {
    const url = await replaceInlineImages(row.url);
    if (url !== row.url) {
      console.log(`  ↳ media [${row.section || 'sin sección'}]: ${row.id}`);
      await patchRow('media', 'id', row.id, { url });
    }
  }
}

async function migrateRestaurants() {
  console.log('\n🏪 restaurants');
  const rows = await rest('restaurants?select=id,slug,logo_url,banner_url&limit=1000');
  stats.rowsInspected += rows.length;

  for (const row of rows) {
    const logoUrl = await replaceInlineImages(row.logo_url);
    const bannerUrl = await replaceInlineImages(row.banner_url);
    if (logoUrl !== row.logo_url || bannerUrl !== row.banner_url) {
      console.log(`  ↳ ${row.slug || row.id}`);
      await patchRow('restaurants', 'id', row.id, {
        logo_url: logoUrl,
        banner_url: bannerUrl,
      });
    }
  }
}

async function migrateAdminUsers() {
  console.log('\n👤 admin_users');
  const rows = await rest('admin_users?select=id,email,yape_qr_url&limit=1000');
  stats.rowsInspected += rows.length;

  for (const row of rows) {
    const yapeQrUrl = await replaceInlineImages(row.yape_qr_url);
    if (yapeQrUrl !== row.yape_qr_url) {
      console.log(`  ↳ ${row.email || row.id}`);
      await patchRow('admin_users', 'id', row.id, { yape_qr_url: yapeQrUrl });
    }
  }
}

async function run() {
  console.log(`🚀 Migrando imágenes inline a Supabase Storage${dryRun ? ' (DRY RUN)' : ''}...`);

  await migrateProductImages();
  await migrateSiteSettings();
  await migrateMedia();
  await migrateRestaurants();
  await migrateAdminUsers();

  const savedBytes = Math.max(0, stats.originalBytes - stats.optimizedBytes);
  console.log('\n🎉 Migración completada.');
  console.log(`   Filas revisadas: ${stats.rowsInspected}`);
  console.log(`   Imágenes inline encontradas: ${stats.imagesFound}`);
  console.log(`   Imágenes subidas: ${stats.uploaded}`);
  console.log(`   Filas actualizadas: ${stats.rowsUpdated}`);
  console.log(`   Tamaño original: ${(stats.originalBytes / 1024 / 1024).toFixed(2)} MB`);
  console.log(`   Tamaño WebP: ${(stats.optimizedBytes / 1024 / 1024).toFixed(2)} MB`);
  console.log(`   Ahorro estimado: ${(savedBytes / 1024 / 1024).toFixed(2)} MB`);
  if (dryRun) console.log('   (No se subió ni actualizó nada)');
}

run().catch((error) => {
  console.error('\n❌ Error:', error);
  process.exit(1);
});
