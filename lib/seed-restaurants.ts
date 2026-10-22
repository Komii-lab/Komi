import { createAdminClient } from '@/lib/supabase/server';
import { memoryCache } from '@/lib/cache/memory-cache';
import bcrypt from 'bcryptjs';

const RESTAURANT_QUEBRAVAZO_ID = '00000000-0000-4000-a000-000000000001';
const RESTAURANT_BAJONERO_ID    = '00000000-0000-4000-a000-000000000002';
const RESTAURANT_ARRECIFE_ID    = '00000000-0000-4000-a000-000000000003';
const RESTAURANT_RINCON_ID      = '00000000-0000-4000-a000-000000000004';

export async function runRestaurantSeed() {
  try {
    const supabase = createAdminClient();
    const defaultPassword = 'password123';
    const passwordHash = await bcrypt.hash(defaultPassword, 10);

    // =========================================================================
    // 1. RESTAURANTES
    // =========================================================================
    const restaurantsConfig = [
      {
        id: RESTAURANT_QUEBRAVAZO_ID,
        name: '¡Qué Bravazo! Restobar & Grill',
        slug: 'quebravazo',
        domain: 'quebravazo.komi.app',
        phone: '51946826535',
        email: 'contacto@quebravazo.pe',
        address: 'Urb. Los Jardines de San Andrés Mz C-A Lt 05, Pisco, Ica',
        logo_url: '/logo_que_bravazo.png',
        banner_url: '/Fondo restaurante.png',
        primary_color: '#ea580c',
        plan: 'pro',
        status: 'active',
      },
      {
        id: RESTAURANT_BAJONERO_ID,
        name: 'El Bajonero Sánguches & Burgers',
        slug: 'el-bajonero',
        domain: 'el-bajonero.komi.app',
        phone: '983495868',
        email: 'carlos@elbajonero.pe',
        address: 'Av. Gran Chimú 742, Zárate, Lima',
        logo_url: 'https://images.unsplash.com/photo-1550547660-d9450f859349?w=300&auto=format&fit=crop&q=80',
        banner_url: 'https://images.unsplash.com/photo-1550547660-d9450f859349?w=1200&auto=format&fit=crop&q=80',
        primary_color: '#f59e0b',
        plan: 'starter',
        status: 'active',
      },
      {
        id: RESTAURANT_ARRECIFE_ID,
        name: 'El Arrecife Marino Cevichería & Restobar',
        slug: 'el-arrecife',
        domain: 'el-arrecife.komi.app',
        phone: '981234567',
        email: 'walter@elarrecife.pe',
        address: 'Av. El Sol 410, Chorrillos, Lima',
        logo_url: 'https://images.unsplash.com/photo-1534422298391-e4f8c172dddb?w=300&auto=format&fit=crop&q=80',
        banner_url: 'https://images.unsplash.com/photo-1534422298391-e4f8c172dddb?w=1200&auto=format&fit=crop&q=80',
        primary_color: '#0284c7',
        plan: 'pro',
        status: 'active',
      },
      {
        id: RESTAURANT_RINCON_ID,
        name: 'El Rincón de la Gallina & Broaster',
        slug: 'el-rincon-criollo',
        domain: 'el-rincon-criollo.komi.app',
        phone: '987654321',
        email: 'donlucho@elrinconcriollo.pe',
        address: 'Av. Próceres de la Independencia 1820, SJL, Lima',
        logo_url: 'https://images.unsplash.com/photo-1547496502-affa22d38842?w=300&auto=format&fit=crop&q=80',
        banner_url: 'https://images.unsplash.com/photo-1547496502-affa22d38842?w=1200&auto=format&fit=crop&q=80',
        primary_color: '#dc2626',
        plan: 'pro',
        status: 'active',
      },
    ];

    for (const rest of restaurantsConfig) {
      await supabase
        .from('restaurants')
        .upsert(
          {
            ...rest,
          },
          { onConflict: 'slug' }
        );
    }

    // Obtener los IDs reales generados o existentes en la base de datos
    const restaurantIds: Record<string, string> = {
      'quebravazo': RESTAURANT_QUEBRAVAZO_ID,
      'el-bajonero': RESTAURANT_BAJONERO_ID,
      'el-arrecife': RESTAURANT_ARRECIFE_ID,
      'el-rincon-criollo': RESTAURANT_RINCON_ID,
    };

    const { data: dbRests } = await supabase
      .from('restaurants')
      .select('id, slug');

    if (dbRests) {
      for (const r of dbRests) {
        if (r.slug && r.id) {
          restaurantIds[r.slug] = r.id;
        }
      }
    }

    console.log('[Seed] Restaurant IDs vinculados:', restaurantIds);

    // =========================================================================
    // 2. USUARIOS CON ROLES POR RESTAURANTE
    // =========================================================================
    const standardPermissions = [
      'pos.orders.create', 'pos.orders.checkout', 'pos.orders.cancel', 'pos.reports.view',
      'kds.view', 'kds.update_status', 'menu.manage', 'inventory.manage',
      'admin.metrics.view', 'admin.staff.manage', 'admin.settings.manage',
      'tab.dashboard', 'tab.orders', 'tab.mesas', 'tab.pos', 'tab.caja', 'tab.kds', 'tab.menu', 'tab.settings', 'tab.staff'
    ];

    const usersToSeed = [
      // 1. El Bajonero (Sanguchería & Burgers - Plan Starter)
      {
        email: 'carlos@elbajonero.pe',
        name: 'Carlos Mendoza',
        dni: '45812903',
        role: 'owner',
        restaurant_slug: 'el-bajonero',
        branch: 'El Bajonero Principal',
        permissions: standardPermissions,
      },
      {
        email: 'lucia.caja@elbajonero.pe',
        name: 'Lucía Paredes',
        dni: '45812904',
        role: 'cashier',
        restaurant_slug: 'el-bajonero',
        branch: 'El Bajonero Principal',
        permissions: ['pos.orders.create', 'pos.orders.checkout', 'pos.reports.view', 'tab.pos', 'tab.caja', 'tab.orders'],
      },
      {
        email: 'marcos.mozo@elbajonero.pe',
        name: 'Marcos Rivas',
        dni: '45812905',
        role: 'staff',
        restaurant_slug: 'el-bajonero',
        branch: 'El Bajonero Principal',
        permissions: ['pos.orders.create', 'tab.mesas', 'tab.pos'],
      },
      {
        email: 'pedro.cocina@elbajonero.pe',
        name: 'Pedro Sánchez',
        dni: '45812906',
        role: 'chef',
        restaurant_slug: 'el-bajonero',
        branch: 'El Bajonero Principal',
        permissions: ['kds.view', 'kds.update_status', 'tab.kds'],
      },

      // 2. El Arrecife Marino (Cevichería - Plan Pro)
      {
        email: 'walter@elarrecife.pe',
        name: 'Walter Mendoza',
        dni: '70918270',
        role: 'owner',
        restaurant_slug: 'el-arrecife',
        branch: 'El Arrecife Marino Chorrillos',
        permissions: standardPermissions,
      },
      {
        email: 'rosa.caja@elarrecife.pe',
        name: 'Rosa Palomino',
        dni: '70918271',
        role: 'cashier',
        restaurant_slug: 'el-arrecife',
        branch: 'El Arrecife Marino Chorrillos',
        permissions: ['pos.orders.create', 'pos.orders.checkout', 'pos.reports.view', 'tab.pos', 'tab.caja', 'tab.orders'],
      },
      {
        email: 'carmen.mozo@elarrecife.pe',
        name: 'Carmen Flores',
        dni: '70918272',
        role: 'staff',
        restaurant_slug: 'el-arrecife',
        branch: 'El Arrecife Marino Chorrillos',
        permissions: ['pos.orders.create', 'tab.mesas', 'tab.pos'],
      },
      {
        email: 'javier.cocina@elarrecife.pe',
        name: 'Javier Quiroz (Chef Cevichero)',
        dni: '70918273',
        role: 'chef',
        restaurant_slug: 'el-arrecife',
        branch: 'El Arrecife Marino Chorrillos',
        permissions: ['kds.view', 'kds.update_status', 'tab.kds'],
      },

      // 3. El Rincón de la Gallina (Caldos, Broaster & Chaufa - Plan Pro)
      {
        email: 'donlucho@elrinconcriollo.pe',
        name: 'Don Lucho Ramos',
        dni: '09321458',
        role: 'owner',
        restaurant_slug: 'el-rincon-criollo',
        branch: 'El Rincón SJL',
        permissions: standardPermissions,
      },
      {
        email: 'maria.caja@elrinconcriollo.pe',
        name: 'María Ramos',
        dni: '09321459',
        role: 'cashier',
        restaurant_slug: 'el-rincon-criollo',
        branch: 'El Rincón SJL',
        permissions: ['pos.orders.create', 'pos.orders.checkout', 'pos.reports.view', 'tab.pos', 'tab.caja', 'tab.orders'],
      },
      {
        email: 'raul.mozo@elrinconcriollo.pe',
        name: 'Raúl Huamán',
        dni: '09321460',
        role: 'staff',
        restaurant_slug: 'el-rincon-criollo',
        branch: 'El Rincón SJL',
        permissions: ['pos.orders.create', 'tab.mesas', 'tab.pos'],
      },
      {
        email: 'alberto.cocina@elrinconcriollo.pe',
        name: 'Alberto Gómez (Maestro Caldos)',
        dni: '09321461',
        role: 'chef',
        restaurant_slug: 'el-rincon-criollo',
        branch: 'El Rincón SJL',
        permissions: ['kds.view', 'kds.update_status', 'tab.kds'],
      },
    ];

    for (const u of usersToSeed) {
      const restId = restaurantIds[u.restaurant_slug];
      await supabase
        .from('admin_users')
        .upsert(
          {
            email: u.email.toLowerCase().trim(),
            name: u.name,
            dni: u.dni,
            role: u.role,
            restaurant_id: restId,
            branch: u.branch,
            permissions: u.permissions,
            password_hash: passwordHash,
            is_active: true,
          },
          { onConflict: 'email' }
        );
    }

    // =========================================================================
    // 3. CATEGORÍAS REALES POR RESTAURANTE
    // =========================================================================
    const categoriesToSeed = [
      // El Bajonero
      { slug: 'baj-sanguches', name: 'Sánguches Criollos', restaurant_slug: 'el-bajonero', display_order: 1, menu_type: 'rapida' },
      { slug: 'baj-hamburguesas', name: 'Hamburguesas Artesanales', restaurant_slug: 'el-bajonero', display_order: 2, menu_type: 'rapida' },
      { slug: 'baj-salchipapas', name: 'Salchipapas Bajoneras', restaurant_slug: 'el-bajonero', display_order: 3, menu_type: 'rapida' },
      { slug: 'baj-bebidas', name: 'Bebidas & Jugos', restaurant_slug: 'el-bajonero', display_order: 4, menu_type: 'ambos' },

      // El Arrecife Marino
      { slug: 'arr-ceviches', name: 'Ceviches & Tiraditos', restaurant_slug: 'el-arrecife', display_order: 1, menu_type: 'criollo' },
      { slug: 'arr-pescados', name: 'Pescados & Mariscos', restaurant_slug: 'el-arrecife', display_order: 2, menu_type: 'criollo' },
      { slug: 'arr-arroces', name: 'Arroces & Chaufa Marino', restaurant_slug: 'el-arrecife', display_order: 3, menu_type: 'criollo' },
      { slug: 'arr-sopas', name: 'Sopas & Parihuelas', restaurant_slug: 'el-arrecife', display_order: 4, menu_type: 'criollo' },
      { slug: 'arr-bebidas', name: 'Bebidas & Cervezas', restaurant_slug: 'el-arrecife', display_order: 5, menu_type: 'ambos' },

      // El Rincón de la Gallina
      { slug: 'rin-caldos', name: 'Caldos de Gallina & Sopas', restaurant_slug: 'el-rincon-criollo', display_order: 1, menu_type: 'criollo' },
      { slug: 'rin-broaster', name: 'Pollo Broaster & Mostritos', restaurant_slug: 'el-rincon-criollo', display_order: 2, menu_type: 'rapida' },
      { slug: 'rin-alitas', name: 'Alitas Broaster & Crispy', restaurant_slug: 'el-rincon-criollo', display_order: 3, menu_type: 'rapida' },
      { slug: 'rin-chaufas', name: 'Chaufas & Tallarines Wok', restaurant_slug: 'el-rincon-criollo', display_order: 4, menu_type: 'criollo' },
      { slug: 'rin-salchipapas', name: 'Salchipapas & Piques', restaurant_slug: 'el-rincon-criollo', display_order: 5, menu_type: 'rapida' },
      { slug: 'rin-criollos', name: 'Platos Criollos & Platos Fuertes', restaurant_slug: 'el-rincon-criollo', display_order: 6, menu_type: 'criollo' },
      { slug: 'rin-bebidas', name: 'Refrescos Naturales & Gaseosas', restaurant_slug: 'el-rincon-criollo', display_order: 7, menu_type: 'ambos' },
      { slug: 'rin-cervezas', name: 'Cervezas & Bebidas Heladas', restaurant_slug: 'el-rincon-criollo', display_order: 8, menu_type: 'ambos' },
    ];

    const categoryMapBySlug: Record<string, string> = {};

    for (const cat of categoriesToSeed) {
      const restId = restaurantIds[cat.restaurant_slug];
      const { data: existingCat } = await supabase
        .from('categories')
        .select('id')
        .eq('slug', cat.slug)
        .maybeSingle();

      if (existingCat?.id) {
        categoryMapBySlug[cat.slug] = existingCat.id;
        await supabase
          .from('categories')
          .update({
            name: cat.name,
            restaurant_id: restId,
            display_order: cat.display_order,
            menu_type: cat.menu_type,
            is_active: true,
          })
          .eq('id', existingCat.id);
      } else {
        const { data: insertedCat } = await supabase
          .from('categories')
          .insert({
            name: cat.name,
            slug: cat.slug,
            restaurant_id: restId,
            display_order: cat.display_order,
            menu_type: cat.menu_type,
            is_active: true,
          })
          .select('id')
          .single();

        if (insertedCat?.id) {
          categoryMapBySlug[cat.slug] = insertedCat.id;
        }
      }
    }

    // Refrescar mapa de categorías con IDs reales de base de datos
    const { data: dbCats } = await supabase
      .from('categories')
      .select('id, slug');

    if (dbCats) {
      for (const c of dbCats) {
        if (c.slug && c.id) {
          categoryMapBySlug[c.slug] = c.id;
        }
      }
    }

    // =========================================================================
    // 4. PRODUCTOS REALES POR RESTAURANTE
    // =========================================================================
    const productsToSeed = [
      // --- EL BAJONERO (SANGUCHERÍA & BURGERS) ---
      {
        ventify_id: 'baj-prod-001',
        sku: 'BAJ-CHI-01',
        title: 'Pan con Chicharrón Criollo',
        price: 16.00,
        cost_price: 7.00,
        description: 'Crujiente chicharrón de cerdo, camote frito dorado y sarza criolla con hierbabuena en pan artesanal.',
        image: 'https://images.unsplash.com/photo-1509722747041-616f39b57569?w=600&auto=format&fit=crop&q=80',
        category_slug: 'baj-sanguches',
        restaurant_slug: 'el-bajonero',
        menu_types: ['rapida'],
        stock: 35,
        display_order: 1,
      },
      {
        ventify_id: 'baj-prod-002',
        sku: 'BAJ-PAV-02',
        title: 'Pan con Pavo a la Leña',
        price: 17.50,
        cost_price: 8.00,
        description: 'Pavo jugoso horneado a la leña, bañado en su jugo especial con lechuga fresca y sarza criolla.',
        image: 'https://images.unsplash.com/photo-1528735602780-2552fd46c7af?w=600&auto=format&fit=crop&q=80',
        category_slug: 'baj-sanguches',
        restaurant_slug: 'el-bajonero',
        menu_types: ['rapida'],
        stock: 25,
        display_order: 2,
      },
      {
        ventify_id: 'baj-prod-003',
        sku: 'BAJ-BUR-03',
        title: 'Hamburguesa Royal Bajonera',
        price: 18.00,
        cost_price: 7.50,
        description: 'Carne artesanal de res 160g, queso cheddar derretido, huevo frito montado y papas al hilo.',
        image: 'https://images.unsplash.com/photo-1568901346375-23c9450c58cd?w=600&auto=format&fit=crop&q=80',
        category_slug: 'baj-hamburguesas',
        restaurant_slug: 'el-bajonero',
        menu_types: ['rapida'],
        stock: 40,
        display_order: 3,
      },
      {
        ventify_id: 'baj-prod-004',
        sku: 'BAJ-SAL-04',
        title: 'Salchipapa Bajonera Especial',
        price: 19.50,
        cost_price: 8.00,
        description: 'Abundante papa amarilla crocante, salchicha ahumada Frankfurt, huevo a la plancha y todas las cremas de la casa.',
        image: 'https://images.unsplash.com/photo-1585238342024-78d387f4a707?w=600&auto=format&fit=crop&q=80',
        category_slug: 'baj-salchipapas',
        restaurant_slug: 'el-bajonero',
        menu_types: ['rapida'],
        stock: 30,
        display_order: 4,
      },
      {
        ventify_id: 'baj-prod-005',
        sku: 'BAJ-BEB-05',
        title: 'Chicha Morada Especial 1 Litro',
        price: 10.00,
        cost_price: 3.50,
        description: 'Chicha natural de maíz morado con piña, membrillo, clavo y canela bien heladita.',
        image: 'https://images.unsplash.com/photo-1513558161293-cdaf765ed2fd?w=600&auto=format&fit=crop&q=80',
        category_slug: 'baj-bebidas',
        restaurant_slug: 'el-bajonero',
        menu_types: ['ambos'],
        stock: 50,
        display_order: 5,
      },

      // --- EL ARRECIFE MARINO (CEVICHERÍA & RESTOBAR) ---
      {
        ventify_id: 'arr-prod-001',
        sku: 'ARR-CEV-01',
        title: 'Ceviche Clásico de Pescado',
        price: 28.00,
        cost_price: 12.00,
        description: 'Pesca fresca del día marinada al momento en limón norteño, ají limo, cebolla roja, camote glaseado y choclo tierno.',
        image: 'https://images.unsplash.com/photo-1535400255456-984241443b29?w=600&auto=format&fit=crop&q=80',
        category_slug: 'arr-ceviches',
        restaurant_slug: 'el-arrecife',
        menu_types: ['criollo'],
        stock: 30,
        display_order: 1,
      },
      {
        ventify_id: 'arr-prod-002',
        sku: 'ARR-CEV-02',
        title: 'Ceviche Mixto Arrecife',
        price: 34.00,
        cost_price: 15.00,
        description: 'Pescado fresco, langostinos, calamar y pulpo marinado al limón con chicharrón de calamar crocante encima.',
        image: 'https://images.unsplash.com/photo-1534422298391-e4f8c172dddb?w=600&auto=format&fit=crop&q=80',
        category_slug: 'arr-ceviches',
        restaurant_slug: 'el-arrecife',
        menu_types: ['criollo'],
        stock: 25,
        display_order: 2,
      },
      {
        ventify_id: 'arr-prod-003',
        sku: 'ARR-JAL-03',
        title: 'Jalea Mixta Marina',
        price: 36.00,
        cost_price: 16.00,
        description: 'Trozos de pescado y mixtura de mariscos crocantes rebozados, con yucas fritas, sarza criolla y tártara casera.',
        image: 'https://images.unsplash.com/photo-1599488615731-7e5c2823ff28?w=600&auto=format&fit=crop&q=80',
        category_slug: 'arr-pescados',
        restaurant_slug: 'el-arrecife',
        menu_types: ['criollo'],
        stock: 20,
        display_order: 3,
      },
      {
        ventify_id: 'arr-prod-004',
        sku: 'ARR-ARR-04',
        title: 'Arroz con Mariscos Especial',
        price: 32.00,
        cost_price: 13.50,
        description: 'Arroz criollo al pisco con concentrado de mariscos, crema de ají amarillo, langostinos y queso parmesano.',
        image: 'https://images.unsplash.com/photo-1563379091339-03b21ab4a4f8?w=600&auto=format&fit=crop&q=80',
        category_slug: 'arr-arroces',
        restaurant_slug: 'el-arrecife',
        menu_types: ['criollo'],
        stock: 25,
        display_order: 4,
      },
      {
        ventify_id: 'arr-prod-005',
        sku: 'ARR-PAR-05',
        title: 'Parihuela de Pescado & Mariscos',
        price: 35.00,
        cost_price: 15.00,
        description: 'Sopa potente reconfortante marinada con chicha de jora, filete de pescado y frutos del mar con yuyo y limón.',
        image: 'https://images.unsplash.com/photo-1547496502-affa22d38842?w=600&auto=format&fit=crop&q=80',
        category_slug: 'arr-sopas',
        restaurant_slug: 'el-arrecife',
        menu_types: ['criollo'],
        stock: 20,
        display_order: 5,
      },
      {
        ventify_id: 'arr-prod-006',
        sku: 'ARR-CER-06',
        title: 'Cusqueña Trigo Helada 330ml',
        price: 9.00,
        cost_price: 4.50,
        description: 'Cerveza premium de trigo bien helada, el maridaje ideal para ceviches.',
        image: 'https://images.unsplash.com/photo-1608270586620-248524c67de9?w=600&auto=format&fit=crop&q=80',
        category_slug: 'arr-bebidas',
        restaurant_slug: 'el-arrecife',
        menu_types: ['ambos'],
        stock: 60,
        display_order: 6,
      },

      // --- EL RINCÓN DE LA GALLINA (CALDOS, BROASTER & CHAUFA) ---
      // 1. Caldos de Gallina & Sopas
      {
        ventify_id: 'rin-prod-001',
        sku: 'RIN-CAL-01',
        title: 'Caldo de Gallina Especial con Presa y Huevo',
        price: 16.00,
        cost_price: 6.50,
        description: 'Caldo humeante y concentrado de gallina criolla con fideos tallarín, huevo cocido, papa amarilla y cebollita china picada.',
        image: 'https://firebasestorage.googleapis.com/v0/b/ventify-xead3.firebasestorage.app/o/products%2Facct_1758260659839_venticorp%2F1777708426712-pxdfdk6ed8j.webp?alt=media&token=d8c6dc0f-a2ee-44e6-a866-d2a184663133',
        category_slug: 'rin-caldos',
        restaurant_slug: 'el-rincon-criollo',
        menu_types: ['criollo'],
        stock: 45,
        display_order: 1,
        is_featured: true,
        send_to_kitchen: true,
      },
      {
        ventify_id: 'rin-prod-007',
        sku: 'RIN-CAL-02',
        title: 'Caldo de Gallina Clásico (Presa Mediana)',
        price: 12.00,
        cost_price: 5.00,
        description: 'El clásico y sabroso caldo de gallina con fideos tallarín, huevo entero, papa amarilla y porción de rocoto molido con limón al lado.',
        image: 'https://firebasestorage.googleapis.com/v0/b/ventify-xead3.firebasestorage.app/o/products%2Facct_1758260659839_venticorp%2F1777708416179-al7etpiazt8.webp?alt=media&token=0175012e-fb4a-4033-87b8-d387654f5aaf',
        category_slug: 'rin-caldos',
        restaurant_slug: 'el-rincon-criollo',
        menu_types: ['criollo'],
        stock: 50,
        display_order: 2,
        is_featured: false,
        send_to_kitchen: true,
      },
      {
        ventify_id: 'rin-prod-008',
        sku: 'RIN-CAL-03',
        title: 'Caldo de Gallina Poderoso Doble Huevo & Cancha',
        price: 18.00,
        cost_price: 7.50,
        description: 'Receta reconstituyente con presa tierna de gallina, 2 huevos duros, abundante tallarín en caldo dorado concentrado, cebollita china y porción de cancha serrana crocante.',
        image: 'https://firebasestorage.googleapis.com/v0/b/ventify-xead3.firebasestorage.app/o/products%2Facct_1758260659839_venticorp%2F1777708426712-pxdfdk6ed8j.webp?alt=media&token=d8c6dc0f-a2ee-44e6-a866-d2a184663133',
        category_slug: 'rin-caldos',
        restaurant_slug: 'el-rincon-criollo',
        menu_types: ['criollo'],
        stock: 35,
        display_order: 3,
        is_featured: true,
        send_to_kitchen: true,
      },
      {
        ventify_id: 'rin-prod-009',
        sku: 'RIN-CAL-04',
        title: 'Sopa Criolla de Carne Tradicional',
        price: 15.00,
        cost_price: 6.00,
        description: 'Fina sopa criolla con dados de carne de res, fideos cabello de ángel, ají panca aromático, leche evaporada, huevo pochado y crutones de pan frito con orégano.',
        image: 'https://images.unsplash.com/photo-1547496502-affa22d38842?w=600&auto=format&fit=crop&q=80',
        category_slug: 'rin-caldos',
        restaurant_slug: 'el-rincon-criollo',
        menu_types: ['criollo'],
        stock: 30,
        display_order: 4,
        is_featured: false,
        send_to_kitchen: true,
      },
      {
        ventify_id: 'rin-prod-010',
        sku: 'RIN-CAL-05',
        title: 'Sopa Wantán Especial con Pollo y Verduras',
        price: 14.00,
        cost_price: 5.50,
        description: 'Fondo suave y aromático de ave con wantanes rellenos de pollo, col china, pac choy, champiñones y toques de aceite de ajonjolí tostado.',
        image: 'https://images.unsplash.com/photo-1569718212165-3a8278d5f624?w=600&auto=format&fit=crop&q=80',
        category_slug: 'rin-caldos',
        restaurant_slug: 'el-rincon-criollo',
        menu_types: ['criollo'],
        stock: 40,
        display_order: 5,
        is_featured: false,
        send_to_kitchen: true,
      },
      {
        ventify_id: 'rin-prod-011',
        sku: 'RIN-CAL-06',
        title: 'Aguadito Criollo de Gallina & Menudencias',
        price: 13.00,
        cost_price: 5.00,
        description: 'Sopa espesa y sabrosa a base de culantro fresco molido, arroz graneado, choclo desgranado, alverjitas, presa y menudencia tierna de gallina.',
        image: 'https://images.unsplash.com/photo-1547592166-23ac45744acd?w=600&auto=format&fit=crop&q=80',
        category_slug: 'rin-caldos',
        restaurant_slug: 'el-rincon-criollo',
        menu_types: ['criollo'],
        stock: 30,
        display_order: 6,
        is_featured: false,
        send_to_kitchen: true,
      },

      // 2. Pollo Broaster & Mostritos
      {
        ventify_id: 'rin-prod-002',
        sku: 'RIN-BRO-01',
        title: '1/4 Pollo Broaster Clásico con Papas & Ensalada',
        price: 15.50,
        cost_price: 6.00,
        description: '1/4 de pollo crujiente empanizado con el sazonador secreto de la casa, servido con papas fritas doradas, ensalada clásica y todas las cremas.',
        image: 'https://firebasestorage.googleapis.com/v0/b/ventify-xead3.firebasestorage.app/o/products%2Facct_1758260659839_venticorp%2F1775743224693-4lsjjo028pj.jpeg?alt=media&token=0ee66dd5-b8c7-4b53-932c-eac1f05269df',
        category_slug: 'rin-broaster',
        restaurant_slug: 'el-rincon-criollo',
        menu_types: ['rapida'],
        stock: 50,
        display_order: 1,
        is_featured: true,
        send_to_kitchen: true,
      },
      {
        ventify_id: 'rin-prod-012',
        sku: 'RIN-BRO-02',
        title: '1/2 Pollo Broaster Crocante con Papas Grandes',
        price: 29.00,
        cost_price: 11.50,
        description: '2 generosas piezas de pollo broaster crujiente (pecho y pierna), doble porción de papas fritas crocantes y ensalada fresca con vinagreta pollería.',
        image: 'https://firebasestorage.googleapis.com/v0/b/ventify-xead3.firebasestorage.app/o/products%2Facct_1758260659839_venticorp%2F1785176557065-cevkbqtb5zt.jpg?alt=media&token=8ee73c99-7961-4697-bb91-993762f8fda0',
        category_slug: 'rin-broaster',
        restaurant_slug: 'el-rincon-criollo',
        menu_types: ['rapida'],
        stock: 30,
        display_order: 2,
        is_featured: true,
        send_to_kitchen: true,
      },
      {
        ventify_id: 'rin-prod-013',
        sku: 'RIN-BRO-03',
        title: '1 Pollo Broaster Entero Familiar (4 Presas + Papas Familiares)',
        price: 54.00,
        cost_price: 22.00,
        description: 'Pollo entero trozado en 4 presas grandes súper crocantes, fuente familiar de papas fritas doradas, ensalada y surtido de cremas artesanales.',
        image: 'https://images.unsplash.com/photo-1626082927389-6cd097cdc6ec?w=600&auto=format&fit=crop&q=80',
        category_slug: 'rin-broaster',
        restaurant_slug: 'el-rincon-criollo',
        menu_types: ['rapida'],
        stock: 20,
        display_order: 3,
        is_featured: true,
        send_to_kitchen: true,
      },
      {
        ventify_id: 'rin-prod-014',
        sku: 'RIN-BRO-04',
        title: 'El Gran Mostrito Clásico (Chaufa + 1/4 Broaster + Papas)',
        price: 18.00,
        cost_price: 7.00,
        description: 'La combinación favorita del Perú: generoso arroz chaufa al wok ahumado, 1/4 de pollo broaster crujiente, papas fritas crocantes y cremas de la casa.',
        image: 'https://firebasestorage.googleapis.com/v0/b/ventify-xead3.firebasestorage.app/o/products%2Facct_1758260659839_venticorp%2F1774308877375-z95l4s1jiy.jpg?alt=media&token=0de6b230-aa9d-4a1b-b26e-c23b6870848a',
        category_slug: 'rin-broaster',
        restaurant_slug: 'el-rincon-criollo',
        menu_types: ['rapida', 'criollo'],
        stock: 50,
        display_order: 4,
        is_featured: true,
        send_to_kitchen: true,
      },
      {
        ventify_id: 'rin-prod-015',
        sku: 'RIN-BRO-05',
        title: 'Mostrito a lo Pobre (Chaufa + Broaster + Plátano + Huevo Frito)',
        price: 21.00,
        cost_price: 8.50,
        description: 'El mostrito definitivo: arroz chaufa al wok, 1/4 pollo broaster crocante, papas fritas, plátano de la isla frito y huevo frito montado.',
        image: 'https://firebasestorage.googleapis.com/v0/b/ventify-xead3.firebasestorage.app/o/products%2Facct_1758260659839_venticorp%2F1774308877375-z95l4s1jiy.jpg?alt=media&token=0de6b230-aa9d-4a1b-b26e-c23b6870848a',
        category_slug: 'rin-broaster',
        restaurant_slug: 'el-rincon-criollo',
        menu_types: ['rapida', 'criollo'],
        stock: 35,
        display_order: 5,
        is_featured: true,
        send_to_kitchen: true,
      },
      {
        ventify_id: 'rin-prod-016',
        sku: 'RIN-BRO-06',
        title: 'Mostrito Tallarín (Tallarín Saltado + Pollo Broaster + Papas)',
        price: 19.50,
        cost_price: 7.80,
        description: 'Tallarín saltado criollo al wok bien jugoso combinado con 1/4 de crujiente pollo broaster y papas fritas doraditas.',
        image: 'https://firebasestorage.googleapis.com/v0/b/ventify-xead3.firebasestorage.app/o/products%2Facct_1758260659839_venticorp%2F1777695301585-r8l8kw4ttrm.webp?alt=media&token=cb6a9e01-1a30-4d06-9f60-2cc5b9cceeef',
        category_slug: 'rin-broaster',
        restaurant_slug: 'el-rincon-criollo',
        menu_types: ['rapida', 'criollo'],
        stock: 35,
        display_order: 6,
        is_featured: false,
        send_to_kitchen: true,
      },

      // 3. Alitas Broaster & Crispy
      {
        ventify_id: 'rin-prod-017',
        sku: 'RIN-ALI-01',
        title: 'Alitas Broaster Clásicas x 6 con Papas Fritas',
        price: 15.00,
        cost_price: 6.00,
        description: '6 deliciosas alitas de pollo broaster súper crocantes, sazonadas al estilo tradicional y servidas con papas fritas y cremas.',
        image: 'https://firebasestorage.googleapis.com/v0/b/ventify-xead3.firebasestorage.app/o/products%2Facct_1758260659839_venticorp%2F1775743224693-4lsjjo028pj.jpeg?alt=media&token=0ee66dd5-b8c7-4b53-932c-eac1f05269df',
        category_slug: 'rin-alitas',
        restaurant_slug: 'el-rincon-criollo',
        menu_types: ['rapida'],
        stock: 40,
        display_order: 1,
        is_featured: false,
        send_to_kitchen: true,
      },
      {
        ventify_id: 'rin-prod-018',
        sku: 'RIN-ALI-02',
        title: 'Alitas BBQ Dulces & Ahumadas x 6 con Papas Fritas',
        price: 16.50,
        cost_price: 6.80,
        description: '6 alitas doradas bañadas en salsa barbecue ahumada casera con toques de miel y ajonjolí tostado, con papas fritas.',
        image: 'https://firebasestorage.googleapis.com/v0/b/ventify-xead3.firebasestorage.app/o/products%2Facct_1758260659839_venticorp%2F1775743251932-jm8ggp48s4t.jpeg?alt=media&token=2d698a88-9845-432b-aaac-1a7516a27478',
        category_slug: 'rin-alitas',
        restaurant_slug: 'el-rincon-criollo',
        menu_types: ['rapida'],
        stock: 40,
        display_order: 2,
        is_featured: true,
        send_to_kitchen: true,
      },
      {
        ventify_id: 'rin-prod-019',
        sku: 'RIN-ALI-03',
        title: 'Alitas Buffalo Picantes x 6 con Papas Fritas',
        price: 16.50,
        cost_price: 6.80,
        description: '6 alitas crocantes glaseadas en picante salsa Buffalo tradicional con mantequilla y especias, acompañadas de papas fritas doradas.',
        image: 'https://firebasestorage.googleapis.com/v0/b/ventify-xead3.firebasestorage.app/o/products%2Facct_1758260659839_venticorp%2F1775743274887-m6p5mvzzky.jpeg?alt=media&token=eeacb6cb-08e1-4161-bac1-776771fb2ed0',
        category_slug: 'rin-alitas',
        restaurant_slug: 'el-rincon-criollo',
        menu_types: ['rapida'],
        stock: 35,
        display_order: 3,
        is_featured: false,
        send_to_kitchen: true,
      },
      {
        ventify_id: 'rin-prod-020',
        sku: 'RIN-ALI-04',
        title: 'Alitas Acevichadas al Ají Limo x 6 con Papas Fritas',
        price: 17.00,
        cost_price: 7.00,
        description: '6 crujientes alitas bañadas en cremosa salsa acevichada a base de leche de tigre, toques de ají limo y cebollita china picada.',
        image: 'https://firebasestorage.googleapis.com/v0/b/ventify-xead3.firebasestorage.app/o/products%2Facct_1758260659839_venticorp%2F1772326950963-67lj7prs87.jpg?alt=media&token=24cb0907-fdf7-4d53-8e28-d9eb5f946699',
        category_slug: 'rin-alitas',
        restaurant_slug: 'el-rincon-criollo',
        menu_types: ['rapida'],
        stock: 35,
        display_order: 4,
        is_featured: true,
        send_to_kitchen: true,
      },

      // 4. Chaufas & Tallarines Wok
      {
        ventify_id: 'rin-prod-021',
        sku: 'RIN-WOK-01',
        title: 'Arroz Chaufa de Pollo al Wok Ahumado',
        price: 15.00,
        cost_price: 5.80,
        description: 'Arroz salteado en wok a fuego vivo con trozos de pollo, huevo batido, cebolla china, sillao oscuro y aroma a kion.',
        image: 'https://firebasestorage.googleapis.com/v0/b/ventify-xead3.firebasestorage.app/o/products%2Facct_1758260659839_venticorp%2F1777758668513-cgfowykt4bd.webp?alt=media&token=b2227d8a-e69b-4067-8fdc-4e3a13732ea5',
        category_slug: 'rin-chaufas',
        restaurant_slug: 'el-rincon-criollo',
        menu_types: ['criollo'],
        stock: 45,
        display_order: 1,
        is_featured: false,
        send_to_kitchen: true,
      },
      {
        ventify_id: 'rin-prod-022',
        sku: 'RIN-WOK-02',
        title: 'Arroz Chaufa Especial con Wantán Frito (Pollo & Carne)',
        price: 18.00,
        cost_price: 7.20,
        description: 'Chaufa mixto al wok con trozos de pollo tierno y carne de res, acompañado de 4 crocantes wantanes fritos con salsa tamarindo agridulce.',
        image: 'https://firebasestorage.googleapis.com/v0/b/ventify-xead3.firebasestorage.app/o/products%2Facct_1758260659839_venticorp%2F1785176454700-5xrh3jm7qas.webp?alt=media&token=a9aaca0f-ee08-4097-8f83-440225040bb2',
        category_slug: 'rin-chaufas',
        restaurant_slug: 'el-rincon-criollo',
        menu_types: ['criollo'],
        stock: 40,
        display_order: 2,
        is_featured: true,
        send_to_kitchen: true,
      },
      {
        ventify_id: 'rin-prod-023',
        sku: 'RIN-WOK-03',
        title: 'Tallarín Saltado de Pollo Criollo',
        price: 17.00,
        cost_price: 6.50,
        description: 'Fideos gruesos salteados al fuego vivo con trozos de pechuga de pollo, cebolla roja, tomate fresco, ají amarillo y sillao.',
        image: 'https://firebasestorage.googleapis.com/v0/b/ventify-xead3.firebasestorage.app/o/products%2Facct_1758260659839_venticorp%2F1777695301585-r8l8kw4ttrm.webp?alt=media&token=cb6a9e01-1a30-4d06-9f60-2cc5b9cceeef',
        category_slug: 'rin-chaufas',
        restaurant_slug: 'el-rincon-criollo',
        menu_types: ['criollo'],
        stock: 40,
        display_order: 3,
        is_featured: false,
        send_to_kitchen: true,
      },
      {
        ventify_id: 'rin-prod-003',
        sku: 'RIN-TAL-03',
        title: 'Tallarín Saltado de Carne Criollo',
        price: 19.00,
        cost_price: 7.50,
        description: 'Trozos de lomo de res flameados al wok con cebolla crujiente, tomate, ají amarillo y fideos al dente con el punto perfecto de jugo.',
        image: 'https://firebasestorage.googleapis.com/v0/b/ventify-xead3.firebasestorage.app/o/products%2Facct_1758260659839_venticorp%2F1777695257508-ikouq1y8m1p.webp?alt=media&token=223c8f1e-f229-44aa-a038-063a14248059',
        category_slug: 'rin-chaufas',
        restaurant_slug: 'el-rincon-criollo',
        menu_types: ['criollo'],
        stock: 35,
        display_order: 4,
        is_featured: false,
        send_to_kitchen: true,
      },
      {
        ventify_id: 'rin-prod-004',
        sku: 'RIN-AER-04',
        title: 'Aeropuerto Chaufa & Tallarín con Tortilla de Huevo',
        price: 17.50,
        cost_price: 6.80,
        description: 'Clásica fusión chifa-peruana: arroz chaufa y fideos saltados al wok con frejolito chino, pollo y tortilla montada dorada encima.',
        image: 'https://images.unsplash.com/photo-1512058564366-18510be2db19?w=600&auto=format&fit=crop&q=80',
        category_slug: 'rin-chaufas',
        restaurant_slug: 'el-rincon-criollo',
        menu_types: ['criollo'],
        stock: 35,
        display_order: 5,
        is_featured: false,
        send_to_kitchen: true,
      },

      // 5. Platos Criollos & Platos Fuertes
      {
        ventify_id: 'rin-prod-024',
        sku: 'RIN-CRI-01',
        title: 'Lomo Saltado de Carne al Wok con Papas Fritas y Arroz',
        price: 24.00,
        cost_price: 10.00,
        description: 'Tiras de lomo de res flameadas con pisco, cebolla morada, tomate y cilantro, acompañadas de crujientes papas fritas y arroz blanco bien graneado.',
        image: 'https://firebasestorage.googleapis.com/v0/b/ventify-xead3.firebasestorage.app/o/products%2Facct_1758260659839_venticorp%2F1777758697995-jzfnaceqb7b.webp?alt=media&token=a3b5dc76-94c4-4e92-b784-d41166a650c4',
        category_slug: 'rin-criollos',
        restaurant_slug: 'el-rincon-criollo',
        menu_types: ['criollo'],
        stock: 30,
        display_order: 1,
        is_featured: true,
        send_to_kitchen: true,
      },
      {
        ventify_id: 'rin-prod-005',
        sku: 'RIN-CHA-05',
        title: 'Chanfainita Criolla con Papa a la Huancaína',
        price: 16.50,
        cost_price: 6.00,
        description: 'Tradicional chanfainita de bofe aromatizada con orégano y ají panca, acompañada de arroz y papa con crema huancaína cremosa.',
        image: 'https://images.unsplash.com/photo-1544025162-d76694265947?w=600&auto=format&fit=crop&q=80',
        category_slug: 'rin-criollos',
        restaurant_slug: 'el-rincon-criollo',
        menu_types: ['criollo'],
        stock: 25,
        display_order: 2,
        is_featured: false,
        send_to_kitchen: true,
      },
      {
        ventify_id: 'rin-prod-025',
        sku: 'RIN-CRI-02',
        title: 'Ají de Gallina Cremoso con Arroz y Huevo',
        price: 17.50,
        cost_price: 6.80,
        description: 'Pechuga deshilachada en crema suave de ají amarillo, nueces, leche y queso parmesano, servida sobre papas sancochadas, arroz blanco, huevo y aceituna botija.',
        image: 'https://images.unsplash.com/photo-1547496502-affa22d38842?w=600&auto=format&fit=crop&q=80',
        category_slug: 'rin-criollos',
        restaurant_slug: 'el-rincon-criollo',
        menu_types: ['criollo'],
        stock: 30,
        display_order: 3,
        is_featured: true,
        send_to_kitchen: true,
      },
      {
        ventify_id: 'rin-prod-026',
        sku: 'RIN-CRI-03',
        title: 'Carapulcra Chinchana con Sopa Seca y Pollo',
        price: 16.00,
        cost_price: 6.20,
        description: 'Auténtica carapulcra de papa seca y maní tostado acompañada de tallarines en sopa seca albahacada y presa de pollo dorada.',
        image: 'https://firebasestorage.googleapis.com/v0/b/ventify-xead3.firebasestorage.app/o/products%2Facct_1758260659839_venticorp%2F1785602201562-ogh5u3bnjus.jpg?alt=media&token=4225dc21-577e-4ded-ace9-b5a996f7fa5e',
        category_slug: 'rin-criollos',
        restaurant_slug: 'el-rincon-criollo',
        menu_types: ['criollo'],
        stock: 30,
        display_order: 4,
        is_featured: false,
        send_to_kitchen: true,
      },

      // 6. Salchipapas & Piques
      {
        ventify_id: 'rin-prod-027',
        sku: 'RIN-SAL-01',
        title: 'Salchipapa Clásica con Papas Crocantes',
        price: 11.00,
        cost_price: 4.50,
        description: 'Cama abundante de papas fritas recién hechas, salchicha frankfurter en rodajas doradas y cremas de la casa.',
        image: 'https://firebasestorage.googleapis.com/v0/b/ventify-xead3.firebasestorage.app/o/products%2Facct_1758260659839_venticorp%2F1774308657368-uon24n6t8l.jpg?alt=media&token=d27710fe-9d4b-4170-a00d-021efa2410a8',
        category_slug: 'rin-salchipapas',
        restaurant_slug: 'el-rincon-criollo',
        menu_types: ['rapida'],
        stock: 50,
        display_order: 1,
        is_featured: false,
        send_to_kitchen: true,
      },
      {
        ventify_id: 'rin-prod-028',
        sku: 'RIN-SAL-02',
        title: 'Salchibroaster Especial El Rincón',
        price: 18.00,
        cost_price: 7.20,
        description: 'Papas fritas crocantes, rodajas de salchicha frankfurter y trozos crujientes de pollo broaster recién frito bañados en cremas artesanales.',
        image: 'https://firebasestorage.googleapis.com/v0/b/ventify-xead3.firebasestorage.app/o/products%2Facct_1758260659839_venticorp%2F1785225597352-01pjirj6xs44.jpeg?alt=media&token=d3093be3-7bc8-4457-9aa4-f5f10713a365',
        category_slug: 'rin-salchipapas',
        restaurant_slug: 'el-rincon-criollo',
        menu_types: ['rapida'],
        stock: 45,
        display_order: 2,
        is_featured: true,
        send_to_kitchen: true,
      },
      {
        ventify_id: 'rin-prod-029',
        sku: 'RIN-EXT-01',
        title: 'Porción de Wantanes Fritos x 8 con Salsa Tamarindo',
        price: 8.00,
        cost_price: 2.80,
        description: '8 crocantes wantanes dorados al instante con su porción de salsa dulce de tamarindo casera.',
        image: 'https://firebasestorage.googleapis.com/v0/b/ventify-xead3.firebasestorage.app/o/products%2Facct_1758260659839_venticorp%2F1785176454700-5xrh3jm7qas.webp?alt=media&token=a9aaca0f-ee08-4097-8f83-440225040bb2',
        category_slug: 'rin-salchipapas',
        restaurant_slug: 'el-rincon-criollo',
        menu_types: ['rapida', 'criollo'],
        stock: 50,
        display_order: 3,
        is_featured: false,
        send_to_kitchen: true,
      },
      {
        ventify_id: 'rin-prod-030',
        sku: 'RIN-EXT-02',
        title: 'Porción Extra de Papas Fritas Grandes',
        price: 8.00,
        cost_price: 3.00,
        description: 'Generosa porción de papas fritas doraditas y crocantes con sal marina y salsas.',
        image: 'https://firebasestorage.googleapis.com/v0/b/ventify-xead3.firebasestorage.app/o/products%2Facct_1758260659839_venticorp%2F1774308657368-uon24n6t8l.jpg?alt=media&token=d27710fe-9d4b-4170-a00d-021efa2410a8',
        category_slug: 'rin-salchipapas',
        restaurant_slug: 'el-rincon-criollo',
        menu_types: ['rapida'],
        stock: 60,
        display_order: 4,
        is_featured: false,
        send_to_kitchen: true,
      },

      // 7. Refrescos Naturales & Gaseosas
      {
        ventify_id: 'rin-prod-031',
        sku: 'RIN-BEB-01',
        title: 'Jarra de Chicha Morada Casera 1 Litro',
        price: 10.00,
        cost_price: 3.50,
        description: 'Elaborada naturalmente con maíz morado ccollana, piña, manzana, canela, clavo de olor y limón bien heladita.',
        image: 'https://firebasestorage.googleapis.com/v0/b/ventify-xead3.firebasestorage.app/o/products%2Facct_1758260659839_venticorp%2F1774308438380-b0wgkel9a2.jpg?alt=media&token=57a7acbb-20ad-4fd6-bce9-5eb16485114d',
        category_slug: 'rin-bebidas',
        restaurant_slug: 'el-rincon-criollo',
        menu_types: ['ambos'],
        stock: 45,
        display_order: 1,
        is_featured: true,
        send_to_kitchen: false,
      },
      {
        ventify_id: 'rin-prod-032',
        sku: 'RIN-BEB-02',
        title: 'Jarra de Maracuyá Casera 1 Litro',
        price: 10.00,
        cost_price: 3.50,
        description: 'Refrescante jugo natural de pura fruta de maracuyá heladita.',
        image: 'https://firebasestorage.googleapis.com/v0/b/ventify-xead3.firebasestorage.app/o/products%2Facct_1758260659839_venticorp%2F1774308464737-35mlfs4pl8v.png?alt=media&token=ea6032c3-84bd-4bb5-bd3f-e3fa87414dc9',
        category_slug: 'rin-bebidas',
        restaurant_slug: 'el-rincon-criollo',
        menu_types: ['ambos'],
        stock: 45,
        display_order: 2,
        is_featured: true,
        send_to_kitchen: false,
      },
      {
        ventify_id: 'rin-prod-033',
        sku: 'RIN-BEB-03',
        title: 'Vaso de Chicha Morada 500ml',
        price: 5.00,
        cost_price: 1.80,
        description: 'Vaso personal de medio litro de chicha morada natural bien helada.',
        image: 'https://firebasestorage.googleapis.com/v0/b/ventify-xead3.firebasestorage.app/o/products%2Facct_1758260659839_venticorp%2F1774841256964-zj3pxy2bvak.jpg?alt=media&token=2984ffaf-f0a0-4bea-b482-f80d3cd81863',
        category_slug: 'rin-bebidas',
        restaurant_slug: 'el-rincon-criollo',
        menu_types: ['ambos'],
        stock: 60,
        display_order: 3,
        is_featured: false,
        send_to_kitchen: false,
      },
      {
        ventify_id: 'rin-prod-006',
        sku: 'RIN-GAS-01',
        title: 'Inca Kola 500ml Helada',
        price: 4.50,
        cost_price: 2.20,
        description: 'Gaseosa Inca Kola personal de 500ml en botella heladita.',
        image: 'https://firebasestorage.googleapis.com/v0/b/ventify-xead3.firebasestorage.app/o/products%2Facct_1758260659839_venticorp%2F1770788214043-7qtmon80so.jpg?alt=media&token=c958db5b-8692-4348-ad5a-f652d2ceb3c0',
        category_slug: 'rin-bebidas',
        restaurant_slug: 'el-rincon-criollo',
        menu_types: ['ambos'],
        stock: 60,
        display_order: 4,
        is_featured: false,
        send_to_kitchen: false,
      },
      {
        ventify_id: 'rin-prod-034',
        sku: 'RIN-GAS-02',
        title: 'Coca Cola 500ml Helada',
        price: 4.50,
        cost_price: 2.20,
        description: 'Gaseosa Coca Cola personal de 500ml heladita.',
        image: 'https://firebasestorage.googleapis.com/v0/b/ventify-xead3.firebasestorage.app/o/products%2Facct_1758260659839_venticorp%2F1770788260901-i110hnjcb0r.webp?alt=media&token=ea76429e-e7f2-4471-a479-b0b510c2faf5',
        category_slug: 'rin-bebidas',
        restaurant_slug: 'el-rincon-criollo',
        menu_types: ['ambos'],
        stock: 60,
        display_order: 5,
        is_featured: false,
        send_to_kitchen: false,
      },
      {
        ventify_id: 'rin-prod-035',
        sku: 'RIN-GAS-03',
        title: 'Inca Kola 1.5 Lt Helada',
        price: 9.00,
        cost_price: 5.00,
        description: 'Gaseosa Inca Kola mediana de 1.5 Litros ideal para 2 a 3 personas.',
        image: 'https://firebasestorage.googleapis.com/v0/b/ventify-xead3.firebasestorage.app/o/products%2Facct_1758260659839_venticorp%2F1770788580685-bq3j2qaum7t.jpg?alt=media&token=38120097-8a1e-4def-ab3e-da0723004257',
        category_slug: 'rin-bebidas',
        restaurant_slug: 'el-rincon-criollo',
        menu_types: ['ambos'],
        stock: 40,
        display_order: 6,
        is_featured: false,
        send_to_kitchen: false,
      },
      {
        ventify_id: 'rin-prod-036',
        sku: 'RIN-GAS-04',
        title: 'Coca Cola 1.5 Lt Helada',
        price: 9.00,
        cost_price: 5.00,
        description: 'Gaseosa Coca Cola mediana de 1.5 Litros heladita.',
        image: 'https://firebasestorage.googleapis.com/v0/b/ventify-xead3.firebasestorage.app/o/products%2Facct_1758260659839_venticorp%2F1770788614854-xphtkm38vm.webp?alt=media&token=62445df2-dab1-4b6b-badd-064b18a2dd51',
        category_slug: 'rin-bebidas',
        restaurant_slug: 'el-rincon-criollo',
        menu_types: ['ambos'],
        stock: 40,
        display_order: 7,
        is_featured: false,
        send_to_kitchen: false,
      },
      {
        ventify_id: 'rin-prod-037',
        sku: 'RIN-GAS-05',
        title: 'Inca Kola 3 Litros Familiar',
        price: 15.00,
        cost_price: 9.00,
        description: 'Gaseosa Inca Kola presentación familiar de 3 Litros bien helada.',
        image: 'https://firebasestorage.googleapis.com/v0/b/ventify-xead3.firebasestorage.app/o/products%2Facct_1758260659839_venticorp%2F1770269065806-ttwwj3749r.jpg?alt=media&token=b030265a-9c22-4acd-9dc5-115ba549151b',
        category_slug: 'rin-bebidas',
        restaurant_slug: 'el-rincon-criollo',
        menu_types: ['ambos'],
        stock: 30,
        display_order: 8,
        is_featured: false,
        send_to_kitchen: false,
      },
      {
        ventify_id: 'rin-prod-038',
        sku: 'RIN-GAS-06',
        title: 'Coca Cola 3 Litros Familiar',
        price: 15.00,
        cost_price: 9.00,
        description: 'Gaseosa Coca Cola presentación familiar de 3 Litros bien helada.',
        image: 'https://firebasestorage.googleapis.com/v0/b/ventify-xead3.firebasestorage.app/o/products%2Facct_1758260659839_venticorp%2F1770268967385-j7bjz2pbyy8.webp?alt=media&token=d7207349-d039-4247-870b-14bf6d38b11a',
        category_slug: 'rin-bebidas',
        restaurant_slug: 'el-rincon-criollo',
        menu_types: ['ambos'],
        stock: 30,
        display_order: 9,
        is_featured: false,
        send_to_kitchen: false,
      },
      {
        ventify_id: 'rin-prod-039',
        sku: 'RIN-BEB-04',
        title: 'Agua Mineral Cielo 625ml',
        price: 2.00,
        cost_price: 0.90,
        description: 'Agua de mesa pura y refrescante en botella personal de 625ml.',
        image: 'https://firebasestorage.googleapis.com/v0/b/ventify-xead3.firebasestorage.app/o/products%2Facct_1758260659839_venticorp%2F1770269215151-61cjftxuwnp.jpeg?alt=media&token=8941abae-9972-4ef8-b9ce-67d5a985a919',
        category_slug: 'rin-bebidas',
        restaurant_slug: 'el-rincon-criollo',
        menu_types: ['ambos'],
        stock: 60,
        display_order: 10,
        is_featured: false,
        send_to_kitchen: false,
      },

      // 8. Cervezas & Bebidas Heladas
      {
        ventify_id: 'rin-prod-040',
        sku: 'RIN-CER-01',
        title: 'Cerveza Pilsen Callao Botella 630ml Helada',
        price: 8.50,
        cost_price: 4.80,
        description: 'La auténtica cerveza de la amistad en botella grande de 630ml al polo.',
        image: 'https://firebasestorage.googleapis.com/v0/b/ventify-xead3.firebasestorage.app/o/products%2Facct_1758260659839_venticorp%2F1768853710060-vj8eawep15c.jpg?alt=media&token=7b7bb91e-0d60-4d8a-84cc-b7e9c286e23e',
        category_slug: 'rin-cervezas',
        restaurant_slug: 'el-rincon-criollo',
        menu_types: ['ambos'],
        stock: 50,
        display_order: 1,
        is_featured: true,
        send_to_kitchen: false,
      },
      {
        ventify_id: 'rin-prod-041',
        sku: 'RIN-CER-02',
        title: 'Cerveza Pilsen Callao Lata 355ml',
        price: 6.00,
        cost_price: 3.20,
        description: 'Cerveza Pilsen personal en lata de 355ml bien helada.',
        image: 'https://firebasestorage.googleapis.com/v0/b/ventify-xead3.firebasestorage.app/o/products%2Facct_1758260659839_venticorp%2F1770760621034-ahzwjxdpfd7.webp?alt=media&token=117c89d9-79f6-456f-8342-fefceac93238',
        category_slug: 'rin-cervezas',
        restaurant_slug: 'el-rincon-criollo',
        menu_types: ['ambos'],
        stock: 45,
        display_order: 2,
        is_featured: false,
        send_to_kitchen: false,
      },
      {
        ventify_id: 'rin-prod-042',
        sku: 'RIN-CER-03',
        title: 'Cerveza Cusqueña Dorada 330ml',
        price: 7.50,
        cost_price: 4.00,
        description: 'Cerveza premium tipo lager de cebada 100% malteada y lúpulos selectos.',
        image: 'https://firebasestorage.googleapis.com/v0/b/ventify-xead3.firebasestorage.app/o/products%2Facct_1758260659839_venticorp%2F1774841131678-kceqovlk6o.jpg?alt=media&token=ea4b6da0-109d-4d29-8a05-9dcbaf496e8a',
        category_slug: 'rin-cervezas',
        restaurant_slug: 'el-rincon-criollo',
        menu_types: ['ambos'],
        stock: 40,
        display_order: 3,
        is_featured: false,
        send_to_kitchen: false,
      },
    ];

    for (const p of productsToSeed) {
      const restId = restaurantIds[p.restaurant_slug];
      const categoryId = categoryMapBySlug[p.category_slug] || null;

      const record: Record<string, any> = {
        ventify_id: p.ventify_id,
        sku: p.sku,
        title: p.title,
        price: p.price,
        cost_price: p.cost_price,
        suggested_price: p.price + 2,
        stock: p.stock,
        image: p.image,
        description: p.description,
        category_id: categoryId,
        restaurant_id: restId,
        menu_types: p.menu_types,
        display_order: p.display_order,
        is_active: true,
        is_featured: typeof p.is_featured === 'boolean' ? p.is_featured : (p.display_order === 1 || p.display_order === 2),
        send_to_kitchen: typeof p.send_to_kitchen === 'boolean' ? p.send_to_kitchen : true,
      };

      const { data: existingProd } = await supabase
        .from('product_mappings')
        .select('id')
        .eq('ventify_id', p.ventify_id)
        .maybeSingle();

      if (existingProd?.id) {
        await supabase
          .from('product_mappings')
          .update(record)
          .eq('id', existingProd.id);
      } else {
        await supabase
          .from('product_mappings')
          .insert(record);
      }
    }

    // =========================================================================
    // 5. ÓRDENES DEMO REALES POR RESTAURANTE
    // =========================================================================
    try {
      const { data: existingOrders } = await supabase
        .from('waiter_orders')
        .select('id, restaurant_id')
        .in('restaurant_id', [restaurantIds['el-bajonero'], restaurantIds['el-arrecife'], restaurantIds['el-rincon-criollo']]);

      if (!existingOrders || existingOrders.length === 0) {
        const sampleOrders = [
          // 1. El Bajonero
          {
            restaurant_id: restaurantIds['el-bajonero'],
            customer_name: 'Mateo Quispe',
            customer_phone: '992817263',
            table_number: '2',
            order_type: 'mesa',
            status: 'served',
            payment_status: 'paid',
            payment_method: 'yape',
            subtotal: 44.00,
            total: 44.00,
            items: [
              { title: 'Sánguche de Chicharrón Criollo', quantity: 2, price: 16.00, notes: 'Con bastante zarza' },
              { title: 'Chicha Morada Casera 1 Lt', quantity: 1, price: 12.00 }
            ],
            notes: 'Comensal frecuente',
            created_at: new Date(Date.now() - 1000 * 60 * 45).toISOString(),
          },
          {
            restaurant_id: restaurantIds['el-bajonero'],
            customer_name: 'Valeria Gómez',
            customer_phone: '981273918',
            table_number: 'Llevar',
            order_type: 'llevar',
            status: 'served',
            payment_status: 'paid',
            payment_method: 'efectivo',
            subtotal: 51.00,
            total: 51.00,
            items: [
              { title: 'Burger Bajonera Doble Carne & Queso', quantity: 2, price: 21.00, notes: 'Sin cebolla' },
              { title: 'Inca Kola 500ml', quantity: 2, price: 4.50 }
            ],
            notes: 'Para llevar en bolsa biodegradable',
            created_at: new Date(Date.now() - 1000 * 60 * 120).toISOString(),
          },
          {
            restaurant_id: restaurantIds['el-bajonero'],
            customer_name: 'Renzo Flores',
            table_number: '4',
            order_type: 'mesa',
            status: 'served',
            payment_status: 'paid',
            payment_method: 'plin',
            subtotal: 28.00,
            total: 28.00,
            items: [
              { title: 'Salchipapa Clásica con Frankfúrt', quantity: 1, price: 18.00, notes: 'Todas las cremas' },
              { title: 'Jugo de Maracuyá Especial', quantity: 1, price: 10.00 }
            ],
            created_at: new Date(Date.now() - 1000 * 60 * 180).toISOString(),
          },

          // 2. El Arrecife Marino
          {
            restaurant_id: restaurantIds['el-arrecife'],
            customer_name: 'Dra. Patricia Luna',
            customer_phone: '971829304',
            table_number: '1',
            order_type: 'mesa',
            status: 'served',
            payment_status: 'paid',
            payment_method: 'tarjeta',
            subtotal: 78.00,
            total: 78.00,
            items: [
              { title: 'Ceviche Clásico Mixto de Pescado y Mariscos', quantity: 1, price: 34.00, notes: 'Picante medio' },
              { title: 'Arroz con Mariscos a la Criolla', quantity: 1, price: 32.00 },
              { title: 'Chicha Morada Jarra 1.5 Lt', quantity: 1, price: 12.00 }
            ],
            notes: 'Mesa terraza frente al mar',
            created_at: new Date(Date.now() - 1000 * 60 * 35).toISOString(),
          },
          {
            restaurant_id: restaurantIds['el-arrecife'],
            customer_name: 'Guillermo Castro',
            table_number: '3',
            order_type: 'mesa',
            status: 'served',
            payment_status: 'paid',
            payment_method: 'yape',
            subtotal: 62.00,
            total: 62.00,
            items: [
              { title: 'Tiradito Bicolor al Ají Amarillo & Rocoto', quantity: 1, price: 30.00 },
              { title: 'Chicharrón de Calamar Crocante', quantity: 1, price: 28.00 },
              { title: 'Cerveza Cusqueña Trigo Helada', quantity: 1, price: 9.00 }
            ],
            created_at: new Date(Date.now() - 1000 * 60 * 90).toISOString(),
          },

          // 3. El Rincón Criollo
          {
            restaurant_id: restaurantIds['el-rincon-criollo'],
            customer_name: 'César Augusto',
            table_number: '5',
            order_type: 'mesa',
            status: 'served',
            payment_status: 'paid',
            payment_method: 'efectivo',
            subtotal: 47.50,
            total: 47.50,
            items: [
              { title: 'Caldo de Gallina Especial con Presa y Huevo', quantity: 2, price: 16.00, notes: 'Con ají y limón' },
              { title: 'Pollo Broaster Clásico con Papas Nativas', quantity: 1, price: 15.50 }
            ],
            created_at: new Date(Date.now() - 1000 * 60 * 60).toISOString(),
          }
        ];

        await supabase.from('waiter_orders').insert(sampleOrders);
      }
    } catch (orderErr) {
      console.warn('[Seed] No se pudieron sembrar órdenes de muestra:', orderErr);
    }

    // Invalidar caches en memoria completamente
    memoryCache.invalidate('tenant:*');
    memoryCache.invalidate('products:*');
    memoryCache.invalidate('categories:*');
    memoryCache.invalidate('settings:*');
    memoryCache.invalidate('orders:*');

    return {
      ok: true,
      message: 'Base de datos sembrada con éxito: Restaurantes, Usuarios con roles, Categorías y Productos reales.',
      restaurants: restaurantsConfig.map(r => ({
        id: restaurantIds[r.slug],
        name: r.name,
        slug: r.slug,
        plan: r.plan,
        storeUrl: `/t/${r.slug}`,
      })),
      usersSeeded: usersToSeed.length,
      categoriesSeeded: categoriesToSeed.length,
      productsSeeded: productsToSeed.length,
      loginCredentialsHint: 'Contraseña para todos los usuarios demo: password123',
    };
  } catch (err: any) {
    console.error('Error seeding restaurants into database:', err);
    throw err;
  }
}
