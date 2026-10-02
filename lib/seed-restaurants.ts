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
      { slug: 'rin-broaster', name: 'Pollo Broaster Clásico', restaurant_slug: 'el-rincon-criollo', display_order: 2, menu_type: 'rapida' },
      { slug: 'rin-chaufas', name: 'Chaufas & Tallarines', restaurant_slug: 'el-rincon-criollo', display_order: 3, menu_type: 'criollo' },
      { slug: 'rin-criollos', name: 'Platos Criollos', restaurant_slug: 'el-rincon-criollo', display_order: 4, menu_type: 'criollo' },
      { slug: 'rin-bebidas', name: 'Refrescos & Gaseosas', restaurant_slug: 'el-rincon-criollo', display_order: 5, menu_type: 'ambos' },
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
      {
        ventify_id: 'rin-prod-001',
        sku: 'RIN-CAL-01',
        title: 'Caldo de Gallina Especial con Presa y Huevo',
        price: 16.00,
        cost_price: 6.50,
        description: 'Caldo humeante y concentrado de gallina criolla con fideos tallarín, huevo cocido, papa amarilla y cebollita china.',
        image: 'https://images.unsplash.com/photo-1547592166-23ac45744acd?w=600&auto=format&fit=crop&q=80',
        category_slug: 'rin-caldos',
        restaurant_slug: 'el-rincon-criollo',
        menu_types: ['criollo'],
        stock: 45,
        display_order: 1,
      },
      {
        ventify_id: 'rin-prod-002',
        sku: 'RIN-BRO-02',
        title: 'Pollo Broaster Clásico con Papas Nativas',
        price: 15.50,
        cost_price: 6.00,
        description: 'Pieza grande de pollo crujiente empanizado a la perfección, servido con papas fritas crocantes y ensalada fresca.',
        image: 'https://images.unsplash.com/photo-1626082927389-6cd097cdc6ec?w=600&auto=format&fit=crop&q=80',
        category_slug: 'rin-broaster',
        restaurant_slug: 'el-rincon-criollo',
        menu_types: ['rapida'],
        stock: 40,
        display_order: 2,
      },
      {
        ventify_id: 'rin-prod-003',
        sku: 'RIN-TAL-03',
        title: 'Tallarín Saltado de Carne Criollo',
        price: 18.00,
        cost_price: 7.50,
        description: 'Trozos de lomo de res flameados al wok con cebolla, tomate, ají amarillo y fideos al dente con sillao oriental.',
        image: 'https://images.unsplash.com/photo-1552611052-33e04de081de?w=600&auto=format&fit=crop&q=80',
        category_slug: 'rin-chaufas',
        restaurant_slug: 'el-rincon-criollo',
        menu_types: ['criollo'],
        stock: 30,
        display_order: 3,
      },
      {
        ventify_id: 'rin-prod-004',
        sku: 'RIN-AER-04',
        title: 'Aeropuerto Chaufa & Tallarín con Huevo',
        price: 17.00,
        cost_price: 6.50,
        description: 'Fusión criollo-oriental de arroz chaufa y fideos salteados al wok con frijolito chino, pollo y tortilla de huevo encima.',
        image: 'https://images.unsplash.com/photo-1512058564366-18510be2db19?w=600&auto=format&fit=crop&q=80',
        category_slug: 'rin-chaufas',
        restaurant_slug: 'el-rincon-criollo',
        menu_types: ['criollo'],
        stock: 35,
        display_order: 4,
      },
      {
        ventify_id: 'rin-prod-005',
        sku: 'RIN-CHA-05',
        title: 'Chanfainita Criolla con Papa a la Huancaína',
        price: 16.50,
        cost_price: 6.00,
        description: 'Tradicional chanfainita de bofe aromatizada con orégano y ají panca, acompañada de papa con crema huancaína cremosa.',
        image: 'https://images.unsplash.com/photo-1544025162-d76694265947?w=600&auto=format&fit=crop&q=80',
        category_slug: 'rin-criollos',
        restaurant_slug: 'el-rincon-criollo',
        menu_types: ['criollo'],
        stock: 25,
        display_order: 5,
      },
      {
        ventify_id: 'rin-prod-006',
        sku: 'RIN-GAS-06',
        title: 'Inca Kola 500ml Helada',
        price: 4.50,
        cost_price: 2.20,
        description: 'La bebida de sabor nacional en botella personal de 500ml bien helada.',
        image: 'https://images.unsplash.com/photo-1622483767028-3f66f32aef97?w=600&auto=format&fit=crop&q=80',
        category_slug: 'rin-bebidas',
        restaurant_slug: 'el-rincon-criollo',
        menu_types: ['ambos'],
        stock: 50,
        display_order: 6,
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
        is_featured: p.display_order === 1 || p.display_order === 2,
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
