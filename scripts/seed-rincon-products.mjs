#!/usr/bin/env node
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { createClient } from '@supabase/supabase-js';

// Polyfill WebSocket para Node < 22 y supabase-js realtime
if (typeof globalThis.WebSocket === 'undefined') {
  globalThis.WebSocket = class {};
}

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');

// Cargar variables de entorno de .env y .env.local
function loadEnv() {
  const envFiles = ['.env', '.env.local'];
  const envVars = {};

  for (const file of envFiles) {
    const fullPath = path.join(rootDir, file);
    if (fs.existsSync(fullPath)) {
      const content = fs.readFileSync(fullPath, 'utf-8');
      const lines = content.split('\n');
      for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed || trimmed.startsWith('#')) continue;
        const eqIdx = trimmed.indexOf('=');
        if (eqIdx > 0) {
          const key = trimmed.substring(0, eqIdx).trim();
          const val = trimmed.substring(eqIdx + 1).trim();
          envVars[key] = val;
        }
      }
    }
  }
  return envVars;
}

const env = loadEnv();
const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY || env.SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseUrl || !supabaseKey) {
  console.error('❌ Error: Variables de entorno NEXT_PUBLIC_SUPABASE_URL y SUPABASE_SERVICE_ROLE_KEY requeridas.');
  process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseKey, {
  auth: {
    autoRefreshToken: false,
    persistSession: false,
  },
});

async function main() {
  console.log('🚀 Iniciando script de carga de productos para "El Rincón de la Gallina & Broaster"...');

  // 1. Obtener restaurante
  const { data: restaurant, error: restErr } = await supabase
    .from('restaurants')
    .select('id, name, slug')
    .eq('slug', 'el-rincon-criollo')
    .maybeSingle();

  if (restErr || !restaurant) {
    console.error('❌ No se encontró el restaurante con slug "el-rincon-criollo":', restErr);
    process.exit(1);
  }

  const restaurantId = restaurant.id;
  console.log(`✅ Restaurante encontrado: ${restaurant.name} (${restaurant.slug}) - ID: ${restaurantId}`);

  // 2. Definir Categorías completas del Rincón de la Gallina & Broaster
  const categoriesDef = [
    {
      slug: 'rin-caldos',
      name: 'Caldos de Gallina & Sopas',
      display_order: 1,
      menu_type: 'criollo',
      charges_taper: true,
      send_to_kitchen: true,
      description: 'Caldos concentrados de gallina criolla fresca, sopas reconfortantes y tradicionales.',
    },
    {
      slug: 'rin-broaster',
      name: 'Pollo Broaster & Mostritos',
      display_order: 2,
      menu_type: 'rapida',
      charges_taper: true,
      send_to_kitchen: true,
      description: 'Crujiente y jugoso pollo broaster dorado al momento con papas fritas y cremas.',
    },
    {
      slug: 'rin-alitas',
      name: 'Alitas Broaster & Crispy',
      display_order: 3,
      menu_type: 'rapida',
      charges_taper: true,
      send_to_kitchen: true,
      description: 'Alitas crocantes bañadas en exquisitas salsas BBQ, Búfalo y Acevichada.',
    },
    {
      slug: 'rin-chaufas',
      name: 'Chaufas & Tallarines Wok',
      display_order: 4,
      menu_type: 'criollo',
      charges_taper: true,
      send_to_kitchen: true,
      description: 'Salteados al fuego vivo con sazón oriental-peruana y verduras frescas.',
    },
    {
      slug: 'rin-salchipapas',
      name: 'Salchipapas & Piques',
      display_order: 5,
      menu_type: 'rapida',
      charges_taper: true,
      send_to_kitchen: true,
      description: 'Abundantes porciones de papas fritas crocantes, salchichas finas y salsas caseras.',
    },
    {
      slug: 'rin-criollos',
      name: 'Platos Criollos & Platos Fuertes',
      display_order: 6,
      menu_type: 'criollo',
      charges_taper: true,
      send_to_kitchen: true,
      description: 'Guisos tradicionales criollos preparados con insumos selectos y gran sabor hogareño.',
    },
    {
      slug: 'rin-bebidas',
      name: 'Refrescos Naturales & Gaseosas',
      display_order: 7,
      menu_type: 'ambos',
      charges_taper: false,
      send_to_kitchen: false,
      description: 'Chicha morada casera, maracuyá heladita y variedad de gaseosas personales y familiares.',
    },
    {
      slug: 'rin-cervezas',
      name: 'Cervezas & Bebidas Heladas',
      display_order: 8,
      menu_type: 'ambos',
      charges_taper: false,
      send_to_kitchen: false,
      description: 'Cervezas nacionales y artesanales bien frías para acompañar.',
    },
  ];

  const categoryMap = {};

  for (const cat of categoriesDef) {
    const { data: existingCat } = await supabase
      .from('categories')
      .select('id')
      .eq('slug', cat.slug)
      .maybeSingle();

    if (existingCat?.id) {
      const { data: updatedCat } = await supabase
        .from('categories')
        .update({
          name: cat.name,
          restaurant_id: restaurantId,
          display_order: cat.display_order,
          menu_type: cat.menu_type,
          charges_taper: cat.charges_taper,
          send_to_kitchen: cat.send_to_kitchen,
          description: cat.description,
          is_active: true,
        })
        .eq('id', existingCat.id)
        .select('id')
        .single();

      categoryMap[cat.slug] = updatedCat ? updatedCat.id : existingCat.id;
    } else {
      const { data: insertedCat, error: insErr } = await supabase
        .from('categories')
        .insert({
          name: cat.name,
          slug: cat.slug,
          restaurant_id: restaurantId,
          display_order: cat.display_order,
          menu_type: cat.menu_type,
          charges_taper: cat.charges_taper,
          send_to_kitchen: cat.send_to_kitchen,
          description: cat.description,
          is_active: true,
        })
        .select('id')
        .single();

      if (insErr) {
        console.error(`⚠️ Error al insertar categoría ${cat.slug}:`, insErr);
      } else if (insertedCat) {
        categoryMap[cat.slug] = insertedCat.id;
      }
    }
  }

  console.log(`✅ ${Object.keys(categoryMap).length} categorías listas y vinculadas a "${restaurant.name}".`);

  // 3. Catálogo especializado de productos
  const products = [
    // --- 1. CALDOS DE GALLINA & SOPAS ---
    {
      ventify_id: 'rin-prod-001',
      sku: 'RIN-CAL-01',
      title: 'Caldo de Gallina Especial con Presa y Huevo',
      price: 16.00,
      cost_price: 6.50,
      suggested_price: 18.00,
      category_slug: 'rin-caldos',
      menu_types: ['criollo'],
      stock: 45,
      display_order: 1,
      is_featured: true,
      send_to_kitchen: true,
      description: 'Caldo humeante y concentrado de gallina criolla con presa grande (pecho o pierna), fideos tallarín, huevo cocido, papa amarilla y cebollita china picada.',
      image: 'https://firebasestorage.googleapis.com/v0/b/ventify-xead3.firebasestorage.app/o/products%2Facct_1758260659839_venticorp%2F1777708426712-pxdfdk6ed8j.webp?alt=media&token=d8c6dc0f-a2ee-44e6-a866-d2a184663133',
    },
    {
      ventify_id: 'rin-prod-007',
      sku: 'RIN-CAL-02',
      title: 'Caldo de Gallina Clásico (Presa Mediana)',
      price: 12.00,
      cost_price: 5.00,
      suggested_price: 14.00,
      category_slug: 'rin-caldos',
      menu_types: ['criollo'],
      stock: 50,
      display_order: 2,
      is_featured: false,
      send_to_kitchen: true,
      description: 'El clásico y sabroso caldo de gallina con fideos tallarín, huevo entero, papa amarilla y porción de rocoto molido con limón al lado.',
      image: 'https://firebasestorage.googleapis.com/v0/b/ventify-xead3.firebasestorage.app/o/products%2Facct_1758260659839_venticorp%2F1777708416179-al7etpiazt8.webp?alt=media&token=0175012e-fb4a-4033-87b8-d387654f5aaf',
    },
    {
      ventify_id: 'rin-prod-008',
      sku: 'RIN-CAL-03',
      title: 'Caldo de Gallina Poderoso Doble Huevo & Cancha',
      price: 18.00,
      cost_price: 7.50,
      suggested_price: 20.00,
      category_slug: 'rin-caldos',
      menu_types: ['criollo'],
      stock: 35,
      display_order: 3,
      is_featured: true,
      send_to_kitchen: true,
      description: 'Receta reconstituyente con presa tierna de gallina, 2 huevos duros, abundante tallarín en caldo dorado concentrado, cebollita china y porción de cancha serrana crocante.',
      image: 'https://firebasestorage.googleapis.com/v0/b/ventify-xead3.firebasestorage.app/o/products%2Facct_1758260659839_venticorp%2F1777708426712-pxdfdk6ed8j.webp?alt=media&token=d8c6dc0f-a2ee-44e6-a866-d2a184663133',
    },
    {
      ventify_id: 'rin-prod-009',
      sku: 'RIN-CAL-04',
      title: 'Sopa Criolla de Carne Tradicional',
      price: 15.00,
      cost_price: 6.00,
      suggested_price: 17.00,
      category_slug: 'rin-caldos',
      menu_types: ['criollo'],
      stock: 30,
      display_order: 4,
      is_featured: false,
      send_to_kitchen: true,
      description: 'Fina sopa criolla con dados de carne de res, fideos cabello de ángel, ají panca aromático, leche evaporada, huevo pochado y crutones de pan frito con orégano.',
      image: 'https://images.unsplash.com/photo-1547496502-affa22d38842?w=600&auto=format&fit=crop&q=80',
    },
    {
      ventify_id: 'rin-prod-010',
      sku: 'RIN-CAL-05',
      title: 'Sopa Wantán Especial con Pollo y Verduras',
      price: 14.00,
      cost_price: 5.50,
      suggested_price: 16.00,
      category_slug: 'rin-caldos',
      menu_types: ['criollo'],
      stock: 40,
      display_order: 5,
      is_featured: false,
      send_to_kitchen: true,
      description: 'Fondo suave y aromático de ave con wantanes rellenos de pollo, col china, pac choy, champiñones y toques de aceite de ajonjolí tostado.',
      image: 'https://images.unsplash.com/photo-1569718212165-3a8278d5f624?w=600&auto=format&fit=crop&q=80',
    },
    {
      ventify_id: 'rin-prod-011',
      sku: 'RIN-CAL-06',
      title: 'Aguadito Criollo de Gallina & Menudencias',
      price: 13.00,
      cost_price: 5.00,
      suggested_price: 15.00,
      category_slug: 'rin-caldos',
      menu_types: ['criollo'],
      stock: 30,
      display_order: 6,
      is_featured: false,
      send_to_kitchen: true,
      description: 'Sopa espesa y sabrosa a base de culantro fresco molido, arroz graneado, choclo desgranado, alverjitas, presa y menudencia tierna de gallina.',
      image: 'https://images.unsplash.com/photo-1547592166-23ac45744acd?w=600&auto=format&fit=crop&q=80',
    },

    // --- 2. POLLO BROASTER & MOSTRITOS ---
    {
      ventify_id: 'rin-prod-002',
      sku: 'RIN-BRO-01',
      title: '1/4 Pollo Broaster Clásico con Papas & Ensalada',
      price: 15.50,
      cost_price: 6.00,
      suggested_price: 17.50,
      category_slug: 'rin-broaster',
      menu_types: ['rapida'],
      stock: 50,
      display_order: 1,
      is_featured: true,
      send_to_kitchen: true,
      description: '1/4 de pollo crujiente empanizado con el sazonador secreto de la casa, servido con papas fritas doradas, ensalada clásica y todas las cremas.',
      image: 'https://firebasestorage.googleapis.com/v0/b/ventify-xead3.firebasestorage.app/o/products%2Facct_1758260659839_venticorp%2F1775743224693-4lsjjo028pj.jpeg?alt=media&token=0ee66dd5-b8c7-4b53-932c-eac1f05269df',
    },
    {
      ventify_id: 'rin-prod-012',
      sku: 'RIN-BRO-02',
      title: '1/2 Pollo Broaster Crocante con Papas Grandes',
      price: 29.00,
      cost_price: 11.50,
      suggested_price: 32.00,
      category_slug: 'rin-broaster',
      menu_types: ['rapida'],
      stock: 30,
      display_order: 2,
      is_featured: true,
      send_to_kitchen: true,
      description: '2 generosas piezas de pollo broaster crujiente (pecho y pierna), doble porción de papas fritas crocantes y ensalada fresca con vinagreta pollería.',
      image: 'https://firebasestorage.googleapis.com/v0/b/ventify-xead3.firebasestorage.app/o/products%2Facct_1758260659839_venticorp%2F1785176557065-cevkbqtb5zt.jpg?alt=media&token=8ee73c99-7961-4697-bb91-993762f8fda0',
    },
    {
      ventify_id: 'rin-prod-013',
      sku: 'RIN-BRO-03',
      title: '1 Pollo Broaster Entero Familiar (4 Presas + Papas Familiares)',
      price: 54.00,
      cost_price: 22.00,
      suggested_price: 58.00,
      category_slug: 'rin-broaster',
      menu_types: ['rapida'],
      stock: 20,
      display_order: 3,
      is_featured: true,
      send_to_kitchen: true,
      description: 'Pollo entero trozado en 4 presas grandes súper crocantes, fuente familiar de papas fritas doradas, ensalada y surtido de cremas artesanales.',
      image: 'https://images.unsplash.com/photo-1626082927389-6cd097cdc6ec?w=600&auto=format&fit=crop&q=80',
    },
    {
      ventify_id: 'rin-prod-014',
      sku: 'RIN-BRO-04',
      title: 'El Gran Mostrito Clásico (Chaufa + 1/4 Broaster + Papas)',
      price: 18.00,
      cost_price: 7.00,
      suggested_price: 20.00,
      category_slug: 'rin-broaster',
      menu_types: ['rapida', 'criollo'],
      stock: 50,
      display_order: 4,
      is_featured: true,
      send_to_kitchen: true,
      description: 'La combinación favorita del Perú: generoso arroz chaufa al wok ahumado, 1/4 de pollo broaster crujiente, papas fritas crocantes y cremas de la casa.',
      image: 'https://firebasestorage.googleapis.com/v0/b/ventify-xead3.firebasestorage.app/o/products%2Facct_1758260659839_venticorp%2F1774308877375-z95l4s1jiy.jpg?alt=media&token=0de6b230-aa9d-4a1b-b26e-c23b6870848a',
    },
    {
      ventify_id: 'rin-prod-015',
      sku: 'RIN-BRO-05',
      title: 'Mostrito a lo Pobre (Chaufa + Broaster + Plátano + Huevo Frito)',
      price: 21.00,
      cost_price: 8.50,
      suggested_price: 23.00,
      category_slug: 'rin-broaster',
      menu_types: ['rapida', 'criollo'],
      stock: 35,
      display_order: 5,
      is_featured: true,
      send_to_kitchen: true,
      description: 'El mostrito definitivo: arroz chaufa al wok, 1/4 pollo broaster crocante, papas fritas, plátano de la isla frito y huevo frito montado.',
      image: 'https://firebasestorage.googleapis.com/v0/b/ventify-xead3.firebasestorage.app/o/products%2Facct_1758260659839_venticorp%2F1774308877375-z95l4s1jiy.jpg?alt=media&token=0de6b230-aa9d-4a1b-b26e-c23b6870848a',
    },
    {
      ventify_id: 'rin-prod-016',
      sku: 'RIN-BRO-06',
      title: 'Mostrito Tallarín (Tallarín Saltado + Pollo Broaster + Papas)',
      price: 19.50,
      cost_price: 7.80,
      suggested_price: 22.00,
      category_slug: 'rin-broaster',
      menu_types: ['rapida', 'criollo'],
      stock: 35,
      display_order: 6,
      is_featured: false,
      send_to_kitchen: true,
      description: 'Tallarín saltado criollo al wok bien jugoso combinado con 1/4 de crujiente pollo broaster y papas fritas doraditas.',
      image: 'https://firebasestorage.googleapis.com/v0/b/ventify-xead3.firebasestorage.app/o/products%2Facct_1758260659839_venticorp%2F1777695301585-r8l8kw4ttrm.webp?alt=media&token=cb6a9e01-1a30-4d06-9f60-2cc5b9cceeef',
    },

    // --- 3. ALITAS BROASTER & CRISPY ---
    {
      ventify_id: 'rin-prod-017',
      sku: 'RIN-ALI-01',
      title: 'Alitas Broaster Clásicas x 6 con Papas Fritas',
      price: 15.00,
      cost_price: 6.00,
      suggested_price: 17.00,
      category_slug: 'rin-alitas',
      menu_types: ['rapida'],
      stock: 40,
      display_order: 1,
      is_featured: false,
      send_to_kitchen: true,
      description: '6 deliciosas alitas de pollo broaster súper crocantes, sazonadas al estilo tradicional y servidas con papas fritas y cremas.',
      image: 'https://firebasestorage.googleapis.com/v0/b/ventify-xead3.firebasestorage.app/o/products%2Facct_1758260659839_venticorp%2F1775743224693-4lsjjo028pj.jpeg?alt=media&token=0ee66dd5-b8c7-4b53-932c-eac1f05269df',
    },
    {
      ventify_id: 'rin-prod-018',
      sku: 'RIN-ALI-02',
      title: 'Alitas BBQ Dulces & Ahumadas x 6 con Papas Fritas',
      price: 16.50,
      cost_price: 6.80,
      suggested_price: 18.50,
      category_slug: 'rin-alitas',
      menu_types: ['rapida'],
      stock: 40,
      display_order: 2,
      is_featured: true,
      send_to_kitchen: true,
      description: '6 alitas doradas bañadas en salsa barbecue ahumada casera con toques de miel y ajonjolí tostado, con papas fritas.',
      image: 'https://firebasestorage.googleapis.com/v0/b/ventify-xead3.firebasestorage.app/o/products%2Facct_1758260659839_venticorp%2F1775743251932-jm8ggp48s4t.jpeg?alt=media&token=2d698a88-9845-432b-aaac-1a7516a27478',
    },
    {
      ventify_id: 'rin-prod-019',
      sku: 'RIN-ALI-03',
      title: 'Alitas Buffalo Picantes x 6 con Papas Fritas',
      price: 16.50,
      cost_price: 6.80,
      suggested_price: 18.50,
      category_slug: 'rin-alitas',
      menu_types: ['rapida'],
      stock: 35,
      display_order: 3,
      is_featured: false,
      send_to_kitchen: true,
      description: '6 alitas crocantes glaseadas en picante salsa Buffalo tradicional con mantequilla y especias, acompañadas de papas fritas doradas.',
      image: 'https://firebasestorage.googleapis.com/v0/b/ventify-xead3.firebasestorage.app/o/products%2Facct_1758260659839_venticorp%2F1775743274887-m6p5mvzzky.jpeg?alt=media&token=eeacb6cb-08e1-4161-bac1-776771fb2ed0',
    },
    {
      ventify_id: 'rin-prod-020',
      sku: 'RIN-ALI-04',
      title: 'Alitas Acevichadas al Ají Limo x 6 con Papas Fritas',
      price: 17.00,
      cost_price: 7.00,
      suggested_price: 19.00,
      category_slug: 'rin-alitas',
      menu_types: ['rapida'],
      stock: 35,
      display_order: 4,
      is_featured: true,
      send_to_kitchen: true,
      description: '6 crujientes alitas bañadas en cremosa salsa acevichada a base de leche de tigre, toques de ají limo y cebollita china picada.',
      image: 'https://firebasestorage.googleapis.com/v0/b/ventify-xead3.firebasestorage.app/o/products%2Facct_1758260659839_venticorp%2F1772326950963-67lj7prs87.jpg?alt=media&token=24cb0907-fdf7-4d53-8e28-d9eb5f946699',
    },

    // --- 4. CHAUFAS & TALLARINES WOK ---
    {
      ventify_id: 'rin-prod-021',
      sku: 'RIN-WOK-01',
      title: 'Arroz Chaufa de Pollo al Wok Ahumado',
      price: 15.00,
      cost_price: 5.80,
      suggested_price: 17.00,
      category_slug: 'rin-chaufas',
      menu_types: ['criollo'],
      stock: 45,
      display_order: 1,
      is_featured: false,
      send_to_kitchen: true,
      description: 'Arroz salteado en wok a fuego vivo con trozos de pollo, huevo batido, cebolla china, sillao oscuro y aroma a kion.',
      image: 'https://firebasestorage.googleapis.com/v0/b/ventify-xead3.firebasestorage.app/o/products%2Facct_1758260659839_venticorp%2F1777758668513-cgfowykt4bd.webp?alt=media&token=b2227d8a-e69b-4067-8fdc-4e3a13732ea5',
    },
    {
      ventify_id: 'rin-prod-022',
      sku: 'RIN-WOK-02',
      title: 'Arroz Chaufa Especial con Wantán Frito (Pollo & Carne)',
      price: 18.00,
      cost_price: 7.20,
      suggested_price: 20.00,
      category_slug: 'rin-chaufas',
      menu_types: ['criollo'],
      stock: 40,
      display_order: 2,
      is_featured: true,
      send_to_kitchen: true,
      description: 'Chaufa mixto al wok con trozos de pollo tierno y carne de res, acompañado de 4 crocantes wantanes fritos con salsa tamarindo agridulce.',
      image: 'https://firebasestorage.googleapis.com/v0/b/ventify-xead3.firebasestorage.app/o/products%2Facct_1758260659839_venticorp%2F1785176454700-5xrh3jm7qas.webp?alt=media&token=a9aaca0f-ee08-4097-8f83-440225040bb2',
    },
    {
      ventify_id: 'rin-prod-023',
      sku: 'RIN-WOK-03',
      title: 'Tallarín Saltado de Pollo Criollo',
      price: 17.00,
      cost_price: 6.50,
      suggested_price: 19.00,
      category_slug: 'rin-chaufas',
      menu_types: ['criollo'],
      stock: 40,
      display_order: 3,
      is_featured: false,
      send_to_kitchen: true,
      description: 'Fideos gruesos salteados al fuego vivo con trozos de pechuga de pollo, cebolla roja, tomate fresco, ají amarillo y sillao.',
      image: 'https://firebasestorage.googleapis.com/v0/b/ventify-xead3.firebasestorage.app/o/products%2Facct_1758260659839_venticorp%2F1777695301585-r8l8kw4ttrm.webp?alt=media&token=cb6a9e01-1a30-4d06-9f60-2cc5b9cceeef',
    },
    {
      ventify_id: 'rin-prod-003',
      sku: 'RIN-TAL-03',
      title: 'Tallarín Saltado de Carne Criollo',
      price: 19.00,
      cost_price: 7.50,
      suggested_price: 21.00,
      category_slug: 'rin-chaufas',
      menu_types: ['criollo'],
      stock: 35,
      display_order: 4,
      is_featured: false,
      send_to_kitchen: true,
      description: 'Trozos de lomo de res flameados al wok con cebolla crujiente, tomate, ají amarillo y fideos al dente con el punto perfecto de jugo.',
      image: 'https://firebasestorage.googleapis.com/v0/b/ventify-xead3.firebasestorage.app/o/products%2Facct_1758260659839_venticorp%2F1777695257508-ikouq1y8m1p.webp?alt=media&token=223c8f1e-f229-44aa-a038-063a14248059',
    },
    {
      ventify_id: 'rin-prod-004',
      sku: 'RIN-AER-04',
      title: 'Aeropuerto Chaufa & Tallarín con Tortilla de Huevo',
      price: 17.50,
      cost_price: 6.80,
      suggested_price: 19.50,
      category_slug: 'rin-chaufas',
      menu_types: ['criollo'],
      stock: 35,
      display_order: 5,
      is_featured: false,
      send_to_kitchen: true,
      description: 'Clásica fusión chifa-peruana: arroz chaufa y fideos saltados al wok con frejolito chino, pollo y tortilla montada dorada encima.',
      image: 'https://images.unsplash.com/photo-1512058564366-18510be2db19?w=600&auto=format&fit=crop&q=80',
    },

    // --- 5. PLATOS CRIOLLOS & PLATOS FUERTES ---
    {
      ventify_id: 'rin-prod-024',
      sku: 'RIN-CRI-01',
      title: 'Lomo Saltado de Carne al Wok con Papas Fritas y Arroz',
      price: 24.00,
      cost_price: 10.00,
      suggested_price: 26.00,
      category_slug: 'rin-criollos',
      menu_types: ['criollo'],
      stock: 30,
      display_order: 1,
      is_featured: true,
      send_to_kitchen: true,
      description: 'Tiras de lomo de res flameadas con pisco, cebolla morada, tomate y cilantro, acompañadas de crujientes papas fritas y arroz blanco bien graneado.',
      image: 'https://firebasestorage.googleapis.com/v0/b/ventify-xead3.firebasestorage.app/o/products%2Facct_1758260659839_venticorp%2F1777758697995-jzfnaceqb7b.webp?alt=media&token=a3b5dc76-94c4-4e92-b784-d41166a650c4',
    },
    {
      ventify_id: 'rin-prod-005',
      sku: 'RIN-CHA-05',
      title: 'Chanfainita Criolla con Papa a la Huancaína',
      price: 16.50,
      cost_price: 6.00,
      suggested_price: 18.50,
      category_slug: 'rin-criollos',
      menu_types: ['criollo'],
      stock: 25,
      display_order: 2,
      is_featured: false,
      send_to_kitchen: true,
      description: 'Tradicional chanfainita de bofe aromatizada con orégano y ají panca, acompañada de arroz y papa con crema huancaína cremosa.',
      image: 'https://images.unsplash.com/photo-1544025162-d76694265947?w=600&auto=format&fit=crop&q=80',
    },
    {
      ventify_id: 'rin-prod-025',
      sku: 'RIN-CRI-02',
      title: 'Ají de Gallina Cremoso con Arroz y Huevo',
      price: 17.50,
      cost_price: 6.80,
      suggested_price: 19.50,
      category_slug: 'rin-criollos',
      menu_types: ['criollo'],
      stock: 30,
      display_order: 3,
      is_featured: true,
      send_to_kitchen: true,
      description: 'Pechuga deshilachada en crema suave de ají amarillo, nueces, leche y queso parmesano, servida sobre papas sancochadas, arroz blanco, huevo y aceituna botija.',
      image: 'https://images.unsplash.com/photo-1547496502-affa22d38842?w=600&auto=format&fit=crop&q=80',
    },
    {
      ventify_id: 'rin-prod-026',
      sku: 'RIN-CRI-03',
      title: 'Carapulcra Chinchana con Sopa Seca y Pollo',
      price: 16.00,
      cost_price: 6.20,
      suggested_price: 18.00,
      category_slug: 'rin-criollos',
      menu_types: ['criollo'],
      stock: 30,
      display_order: 4,
      is_featured: false,
      send_to_kitchen: true,
      description: 'Auténtica carapulcra de papa seca y maní tostado acompañada de tallarines en sopa seca albahacada y presa de pollo dorada.',
      image: 'https://firebasestorage.googleapis.com/v0/b/ventify-xead3.firebasestorage.app/o/products%2Facct_1758260659839_venticorp%2F1785602201562-ogh5u3bnjus.jpg?alt=media&token=4225dc21-577e-4ded-ace9-b5a996f7fa5e',
    },

    // --- 6. SALCHIPAPAS & PIQUES ---
    {
      ventify_id: 'rin-prod-027',
      sku: 'RIN-SAL-01',
      title: 'Salchipapa Clásica con Papas Crocantes',
      price: 11.00,
      cost_price: 4.50,
      suggested_price: 13.00,
      category_slug: 'rin-salchipapas',
      menu_types: ['rapida'],
      stock: 50,
      display_order: 1,
      is_featured: false,
      send_to_kitchen: true,
      description: 'Cama abundante de papas fritas recién hechas, salchicha frankfurter en rodajas doradas y cremas de la casa (mayonesa, tártara, mostaza y ají pollero).',
      image: 'https://firebasestorage.googleapis.com/v0/b/ventify-xead3.firebasestorage.app/o/products%2Facct_1758260659839_venticorp%2F1774308657368-uon24n6t8l.jpg?alt=media&token=d27710fe-9d4b-4170-a00d-021efa2410a8',
    },
    {
      ventify_id: 'rin-prod-028',
      sku: 'RIN-SAL-02',
      title: 'Salchibroaster Especial El Rincón',
      price: 18.00,
      cost_price: 7.20,
      suggested_price: 20.00,
      category_slug: 'rin-salchipapas',
      menu_types: ['rapida'],
      stock: 45,
      display_order: 2,
      is_featured: true,
      send_to_kitchen: true,
      description: 'Papas fritas crocantes, rodajas de salchicha frankfurter y trozos crujientes de pollo broaster recién frito bañados en cremas artesanales.',
      image: 'https://firebasestorage.googleapis.com/v0/b/ventify-xead3.firebasestorage.app/o/products%2Facct_1758260659839_venticorp%2F1785225597352-01pjirj6xs44.jpeg?alt=media&token=d3093be3-7bc8-4457-9aa4-f5f10713a365',
    },
    {
      ventify_id: 'rin-prod-029',
      sku: 'RIN-EXT-01',
      title: 'Porción de Wantanes Fritos x 8 con Salsa Tamarindo',
      price: 8.00,
      cost_price: 2.80,
      suggested_price: 10.00,
      category_slug: 'rin-salchipapas',
      menu_types: ['rapida', 'criollo'],
      stock: 50,
      display_order: 3,
      is_featured: false,
      send_to_kitchen: true,
      description: '8 crocantes wantanes dorados al instante con su porción de salsa dulce de tamarindo casera.',
      image: 'https://firebasestorage.googleapis.com/v0/b/ventify-xead3.firebasestorage.app/o/products%2Facct_1758260659839_venticorp%2F1785176454700-5xrh3jm7qas.webp?alt=media&token=a9aaca0f-ee08-4097-8f83-440225040bb2',
    },
    {
      ventify_id: 'rin-prod-030',
      sku: 'RIN-EXT-02',
      title: 'Porción Extra de Papas Fritas Grandes',
      price: 8.00,
      cost_price: 3.00,
      suggested_price: 9.50,
      category_slug: 'rin-salchipapas',
      menu_types: ['rapida'],
      stock: 60,
      display_order: 4,
      is_featured: false,
      send_to_kitchen: true,
      description: 'Generosa porción de papas fritas doraditas y crocantes con sal marina y salsas.',
      image: 'https://firebasestorage.googleapis.com/v0/b/ventify-xead3.firebasestorage.app/o/products%2Facct_1758260659839_venticorp%2F1774308657368-uon24n6t8l.jpg?alt=media&token=d27710fe-9d4b-4170-a00d-021efa2410a8',
    },

    // --- 7. REFRESCOS NATURALES & GASEOSAS ---
    {
      ventify_id: 'rin-prod-031',
      sku: 'RIN-BEB-01',
      title: 'Jarra de Chicha Morada Casera 1 Litro',
      price: 10.00,
      cost_price: 3.50,
      suggested_price: 12.00,
      category_slug: 'rin-bebidas',
      menu_types: ['ambos'],
      stock: 45,
      display_order: 1,
      is_featured: true,
      send_to_kitchen: false,
      description: 'Elaborada naturalmente con maíz morado ccollana, cáscara de piña, manzana, membrillo, canela, clavo de olor y gotas de limón fresco bien heladita.',
      image: 'https://firebasestorage.googleapis.com/v0/b/ventify-xead3.firebasestorage.app/o/products%2Facct_1758260659839_venticorp%2F1774308438380-b0wgkel9a2.jpg?alt=media&token=57a7acbb-20ad-4fd6-bce9-5eb16485114d',
    },
    {
      ventify_id: 'rin-prod-032',
      sku: 'RIN-BEB-02',
      title: 'Jarra de Maracuyá Casera 1 Litro',
      price: 10.00,
      cost_price: 3.50,
      suggested_price: 12.00,
      category_slug: 'rin-bebidas',
      menu_types: ['ambos'],
      stock: 45,
      display_order: 2,
      is_featured: true,
      send_to_kitchen: false,
      description: 'Refrescante jugo natural de pura fruta de maracuyá heladita.',
      image: 'https://firebasestorage.googleapis.com/v0/b/ventify-xead3.firebasestorage.app/o/products%2Facct_1758260659839_venticorp%2F1774308464737-35mlfs4pl8v.png?alt=media&token=ea6032c3-84bd-4bb5-bd3f-e3fa87414dc9',
    },
    {
      ventify_id: 'rin-prod-033',
      sku: 'RIN-BEB-03',
      title: 'Vaso de Chicha Morada 500ml',
      price: 5.00,
      cost_price: 1.80,
      suggested_price: 6.00,
      category_slug: 'rin-bebidas',
      menu_types: ['ambos'],
      stock: 60,
      display_order: 3,
      is_featured: false,
      send_to_kitchen: false,
      description: 'Vaso personal de medio litro de chicha morada natural bien helada.',
      image: 'https://firebasestorage.googleapis.com/v0/b/ventify-xead3.firebasestorage.app/o/products%2Facct_1758260659839_venticorp%2F1774841256964-zj3pxy2bvak.jpg?alt=media&token=2984ffaf-f0a0-4bea-b482-f80d3cd81863',
    },
    {
      ventify_id: 'rin-prod-006',
      sku: 'RIN-GAS-01',
      title: 'Inca Kola 500ml Helada',
      price: 4.50,
      cost_price: 2.20,
      suggested_price: 5.50,
      category_slug: 'rin-bebidas',
      menu_types: ['ambos'],
      stock: 60,
      display_order: 4,
      is_featured: false,
      send_to_kitchen: false,
      description: 'Gaseosa Inca Kola personal de 500ml en botella heladita.',
      image: 'https://firebasestorage.googleapis.com/v0/b/ventify-xead3.firebasestorage.app/o/products%2Facct_1758260659839_venticorp%2F1770788214043-7qtmon80so.jpg?alt=media&token=c958db5b-8692-4348-ad5a-f652d2ceb3c0',
    },
    {
      ventify_id: 'rin-prod-034',
      sku: 'RIN-GAS-02',
      title: 'Coca Cola 500ml Helada',
      price: 4.50,
      cost_price: 2.20,
      suggested_price: 5.50,
      category_slug: 'rin-bebidas',
      menu_types: ['ambos'],
      stock: 60,
      display_order: 5,
      is_featured: false,
      send_to_kitchen: false,
      description: 'Gaseosa Coca Cola personal de 500ml heladita.',
      image: 'https://firebasestorage.googleapis.com/v0/b/ventify-xead3.firebasestorage.app/o/products%2Facct_1758260659839_venticorp%2F1770788260901-i110hnjcb0r.webp?alt=media&token=ea76429e-e7f2-4471-a479-b0b510c2faf5',
    },
    {
      ventify_id: 'rin-prod-035',
      sku: 'RIN-GAS-03',
      title: 'Inca Kola 1.5 Lt Helada',
      price: 9.00,
      cost_price: 5.00,
      suggested_price: 11.00,
      category_slug: 'rin-bebidas',
      menu_types: ['ambos'],
      stock: 40,
      display_order: 6,
      is_featured: false,
      send_to_kitchen: false,
      description: 'Gaseosa Inca Kola mediana de 1.5 Litros ideal para 2 a 3 personas.',
      image: 'https://firebasestorage.googleapis.com/v0/b/ventify-xead3.firebasestorage.app/o/products%2Facct_1758260659839_venticorp%2F1770788580685-bq3j2qaum7t.jpg?alt=media&token=38120097-8a1e-4def-ab3e-da0723004257',
    },
    {
      ventify_id: 'rin-prod-036',
      sku: 'RIN-GAS-04',
      title: 'Coca Cola 1.5 Lt Helada',
      price: 9.00,
      cost_price: 5.00,
      suggested_price: 11.00,
      category_slug: 'rin-bebidas',
      menu_types: ['ambos'],
      stock: 40,
      display_order: 7,
      is_featured: false,
      send_to_kitchen: false,
      description: 'Gaseosa Coca Cola mediana de 1.5 Litros heladita.',
      image: 'https://firebasestorage.googleapis.com/v0/b/ventify-xead3.firebasestorage.app/o/products%2Facct_1758260659839_venticorp%2F1770788614854-xphtkm38vm.webp?alt=media&token=62445df2-dab1-4b6b-badd-064b18a2dd51',
    },
    {
      ventify_id: 'rin-prod-037',
      sku: 'RIN-GAS-05',
      title: 'Inca Kola 3 Litros Familiar',
      price: 15.00,
      cost_price: 9.00,
      suggested_price: 17.00,
      category_slug: 'rin-bebidas',
      menu_types: ['ambos'],
      stock: 30,
      display_order: 8,
      is_featured: false,
      send_to_kitchen: false,
      description: 'Gaseosa Inca Kola presentación familiar de 3 Litros bien helada.',
      image: 'https://firebasestorage.googleapis.com/v0/b/ventify-xead3.firebasestorage.app/o/products%2Facct_1758260659839_venticorp%2F1770269065806-ttwwj3749r.jpg?alt=media&token=b030265a-9c22-4acd-9dc5-115ba549151b',
    },
    {
      ventify_id: 'rin-prod-038',
      sku: 'RIN-GAS-06',
      title: 'Coca Cola 3 Litros Familiar',
      price: 15.00,
      cost_price: 9.00,
      suggested_price: 17.00,
      category_slug: 'rin-bebidas',
      menu_types: ['ambos'],
      stock: 30,
      display_order: 9,
      is_featured: false,
      send_to_kitchen: false,
      description: 'Gaseosa Coca Cola presentación familiar de 3 Litros bien helada.',
      image: 'https://firebasestorage.googleapis.com/v0/b/ventify-xead3.firebasestorage.app/o/products%2Facct_1758260659839_venticorp%2F1770268967385-j7bjz2pbyy8.webp?alt=media&token=d7207349-d039-4247-870b-14bf6d38b11a',
    },
    {
      ventify_id: 'rin-prod-039',
      sku: 'RIN-BEB-04',
      title: 'Agua Mineral Cielo 625ml',
      price: 2.00,
      cost_price: 0.90,
      suggested_price: 2.50,
      category_slug: 'rin-bebidas',
      menu_types: ['ambos'],
      stock: 60,
      display_order: 10,
      is_featured: false,
      send_to_kitchen: false,
      description: 'Agua de mesa pura y refrescante en botella personal de 625ml (con o sin gas).',
      image: 'https://firebasestorage.googleapis.com/v0/b/ventify-xead3.firebasestorage.app/o/products%2Facct_1758260659839_venticorp%2F1770269215151-61cjftxuwnp.jpeg?alt=media&token=8941abae-9972-4ef8-b9ce-67d5a985a919',
    },

    // --- 8. CERVEZAS & BEBIDAS HELADAS ---
    {
      ventify_id: 'rin-prod-040',
      sku: 'RIN-CER-01',
      title: 'Cerveza Pilsen Callao Botella 630ml Helada',
      price: 8.50,
      cost_price: 4.80,
      suggested_price: 10.00,
      category_slug: 'rin-cervezas',
      menu_types: ['ambos'],
      stock: 50,
      display_order: 1,
      is_featured: true,
      send_to_kitchen: false,
      description: 'La auténtica cerveza de la amistad en botella grande de 630ml al polo.',
      image: 'https://firebasestorage.googleapis.com/v0/b/ventify-xead3.firebasestorage.app/o/products%2Facct_1758260659839_venticorp%2F1768853710060-vj8eawep15c.jpg?alt=media&token=7b7bb91e-0d60-4d8a-84cc-b7e9c286e23e',
    },
    {
      ventify_id: 'rin-prod-041',
      sku: 'RIN-CER-02',
      title: 'Cerveza Pilsen Callao Lata 355ml',
      price: 6.00,
      cost_price: 3.20,
      suggested_price: 7.00,
      category_slug: 'rin-cervezas',
      menu_types: ['ambos'],
      stock: 45,
      display_order: 2,
      is_featured: false,
      send_to_kitchen: false,
      description: 'Cerveza Pilsen personal en lata de 355ml bien helada.',
      image: 'https://firebasestorage.googleapis.com/v0/b/ventify-xead3.firebasestorage.app/o/products%2Facct_1758260659839_venticorp%2F1770760621034-ahzwjxdpfd7.webp?alt=media&token=117c89d9-79f6-456f-8342-fefceac93238',
    },
    {
      ventify_id: 'rin-prod-042',
      sku: 'RIN-CER-03',
      title: 'Cerveza Cusqueña Dorada 330ml',
      price: 7.50,
      cost_price: 4.00,
      suggested_price: 9.00,
      category_slug: 'rin-cervezas',
      menu_types: ['ambos'],
      stock: 40,
      display_order: 3,
      is_featured: false,
      send_to_kitchen: false,
      description: 'Cerveza premium tipo lager de cebada 100% malteada y lúpulos selectos.',
      image: 'https://firebasestorage.googleapis.com/v0/b/ventify-xead3.firebasestorage.app/o/products%2Facct_1758260659839_venticorp%2F1774841131678-kceqovlk6o.jpg?alt=media&token=ea4b6da0-109d-4d29-8a05-9dcbaf496e8a',
    },
  ];

  console.log(`📦 Procesando ${products.length} productos para "${restaurant.name}"...`);

  let insertedCount = 0;
  let updatedCount = 0;

  for (const p of products) {
    const categoryId = categoryMap[p.category_slug];

    const record = {
      ventify_id: p.ventify_id,
      sku: p.sku,
      title: p.title,
      price: p.price,
      cost_price: p.cost_price,
      suggested_price: p.suggested_price,
      stock: p.stock,
      image: p.image,
      description: p.description,
      category_id: categoryId || null,
      restaurant_id: restaurantId,
      menu_types: p.menu_types,
      display_order: p.display_order,
      is_active: true,
      is_featured: !!p.is_featured,
      send_to_kitchen: p.send_to_kitchen,
      available_for_delivery: true,
      is_addon: false,
      extra_data: {
        stock: p.stock,
        cost_price: p.cost_price,
        suggested_price: p.suggested_price,
        send_to_kitchen: p.send_to_kitchen,
        available_for_delivery: true,
        supplier: 'General',
      },
    };

    const { data: existingProd } = await supabase
      .from('product_mappings')
      .select('id')
      .eq('ventify_id', p.ventify_id)
      .maybeSingle();

    if (existingProd?.id) {
      const { error: updErr } = await supabase
        .from('product_mappings')
        .update(record)
        .eq('id', existingProd.id);

      if (updErr) {
        console.error(`⚠️ Error al actualizar ${p.title}:`, updErr);
      } else {
        updatedCount++;
      }
    } else {
      const { error: insErr } = await supabase
        .from('product_mappings')
        .insert(record);

      if (insErr) {
        console.error(`⚠️ Error al insertar ${p.title}:`, insErr);
      } else {
        insertedCount++;
      }
    }
  }

  console.log(`\n🎉 PROCESO COMPLETADO EXITOSAMENTE`);
  console.log(`━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━`);
  console.log(`🏢 Restaurante: ${restaurant.name} (${restaurant.slug})`);
  console.log(`📁 Categorías aseguradas: ${Object.keys(categoryMap).length}`);
  console.log(`✨ Productos nuevos insertados: ${insertedCount}`);
  console.log(`🔄 Productos actualizados: ${updatedCount}`);
  console.log(`📊 Total catálogo activo: ${products.length} productos`);
  console.log(`━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n`);
}

main().catch((err) => {
  console.error('❌ Error fatal durante la ejecución:', err);
  process.exit(1);
});
