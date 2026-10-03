import { NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/server';
import { memoryCache } from '@/lib/cache/memory-cache';
import { verifyAdminAuth } from '@/lib/security/admin-auth';

export interface PresetBanner {
  id: string;
  title: string;
  url: string;
  category?: string;
  description?: string;
  isActive: boolean;
  isDefault?: boolean;
  createdAt?: string;
}

export const DEFAULT_SYSTEM_BANNERS: PresetBanner[] = [
  {
    id: 'banner_fuego_predeterminado',
    title: 'Fuego & Brasas',
    url: '/menú.webp',
    category: 'Brasas & Parrilla',
    description: 'Fondo insignia de fuego ardiente y brasas, ideal para carnes, pollerías y restobares.',
    isActive: true,
    isDefault: true,
    createdAt: new Date().toISOString(),
  },
  {
    id: 'banner_madera_restobar',
    title: 'Madera Rústica Restobar',
    url: '/Fondo restaurante.png',
    category: 'Restobar & Rústico',
    description: 'Elegante madera oscura de taberna, ideal para bares, cafeterías y locales nocturnos.',
    isActive: true,
    isDefault: false,
    createdAt: new Date().toISOString(),
  },
  {
    id: 'banner_frituras_fastfood',
    title: 'Broaster & Fast Food',
    url: '/Fondo frituras.png',
    category: 'Comida Rápida',
    description: 'Ambiente dinámico y tentador para hamburgueserías, alitas, broaster y piqueos.',
    isActive: true,
    isDefault: false,
    createdAt: new Date().toISOString(),
  },
  {
    id: 'banner_platillos_gourmet',
    title: 'Platillos & Sazón Criolla',
    url: '/fondo_de_platillos.jpg',
    category: 'Criollo & Tradicional',
    description: 'Mesa servida con platillos tradicionales para cebicherías, marisquerías y restaurantes criollos.',
    isActive: true,
    isDefault: false,
    createdAt: new Date().toISOString(),
  },
  {
    id: 'banner_menu_dia',
    title: 'Menú Ejecutivo & Pizarra',
    url: '/menu del dia.jpeg',
    category: 'Menú & Ejecutivo',
    description: 'Estilo rústico con pizarra de ofertas y platos del día para locales familiares.',
    isActive: true,
    isDefault: false,
    createdAt: new Date().toISOString(),
  },
];

const SETTINGS_KEY = 'komi_preset_banners';

/**
 * GET: Obtiene la lista de banners predeterminados del sistema.
 * Accesible tanto por el Super Admin (todos) como por los clientes (solo activos).
 */
export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const includeInactive = searchParams.get('all') === 'true';

    const banners = await memoryCache.getOrSet(
      `preset_banners:${includeInactive ? 'all' : 'active'}`,
      async () => {
        const supabase = createAdminClient();
        const { data, error } = await supabase
          .from('site_settings')
          .select('value')
          .eq('key', SETTINGS_KEY)
          .maybeSingle();

        let list: PresetBanner[] = DEFAULT_SYSTEM_BANNERS;
        if (!error && data?.value && Array.isArray(data.value) && data.value.length > 0) {
          list = data.value;
        }

        // Si se solicitan solo activos para los clientes
        if (!includeInactive) {
          return list.filter((b) => b.isActive);
        }
        return list;
      },
      120 // 2 minutos de caché en memoria
    );

    return NextResponse.json({
      success: true,
      banners: banners || DEFAULT_SYSTEM_BANNERS,
    });
  } catch (err: any) {
    console.error('Error fetching preset banners:', err);
    return NextResponse.json({
      success: true,
      banners: DEFAULT_SYSTEM_BANNERS,
    });
  }
}

/**
 * POST / PUT: Guarda o actualiza la lista de banners predeterminados.
 * Restringido estrictamente al Super Administrador.
 */
export async function POST(req: Request) {
  try {
    const auth = await verifyAdminAuth(req, { allowedRoles: ['superadmin', 'owner'] });
    if (!auth.authorized) {
      // También verificar si el usuario es superadmin por email de sesión
      return NextResponse.json({ error: 'No autorizado. Se requieren permisos de Super Administrador.' }, { status: 403 });
    }

    const body = await req.json();
    const supabase = createAdminClient();

    // Obtener la lista actual
    const { data: currentData } = await supabase
      .from('site_settings')
      .select('value')
      .eq('key', SETTINGS_KEY)
      .maybeSingle();

    let list: PresetBanner[] = Array.isArray(currentData?.value) && currentData.value.length > 0
      ? currentData.value
      : [...DEFAULT_SYSTEM_BANNERS];

    const action = body.action || 'save_all';

    if (action === 'save_all' && Array.isArray(body.banners)) {
      list = body.banners;
    } else if (action === 'create' && body.banner) {
      const newBanner: PresetBanner = {
        id: `banner_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
        title: body.banner.title || 'Nueva Portada',
        url: body.banner.url,
        category: body.banner.category || 'General',
        description: body.banner.description || '',
        isActive: body.banner.isActive !== false,
        isDefault: Boolean(body.banner.isDefault),
        createdAt: new Date().toISOString(),
      };

      if (newBanner.isDefault) {
        list = list.map((b) => ({ ...b, isDefault: false }));
      }
      list.push(newBanner);
    } else if (action === 'update' && body.banner && body.banner.id) {
      const targetId = body.banner.id;
      const isDefault = Boolean(body.banner.isDefault);

      list = list.map((b) => {
        if (b.id === targetId) {
          return {
            ...b,
            ...body.banner,
          };
        }
        if (isDefault) {
          return { ...b, isDefault: false };
        }
        return b;
      });
    } else if (action === 'set_default' && body.bannerId) {
      list = list.map((b) => ({
        ...b,
        isDefault: b.id === body.bannerId,
      }));
    } else if (action === 'delete' && body.bannerId) {
      list = list.filter((b) => b.id !== body.bannerId);
      // Asegurar que al menos uno quede como default si se eliminó el predeterminado
      if (!list.some((b) => b.isDefault) && list.length > 0) {
        list[0].isDefault = true;
      }
    } else if (action === 'toggle_active' && body.bannerId) {
      list = list.map((b) => (b.id === body.bannerId ? { ...b, isActive: !b.isActive } : b));
    }

    // Persistir en site_settings
    const { error: upsertErr } = await supabase
      .from('site_settings')
      .upsert(
        {
          key: SETTINGS_KEY,
          value: list,
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'key' }
      );

    if (upsertErr) {
      throw new Error(upsertErr.message);
    }

    // Invalidar caché
    memoryCache.invalidate('preset_banners:*');

    return NextResponse.json({
      success: true,
      banners: list,
    });
  } catch (err: any) {
    console.error('Error in preset-banners route:', err);
    return NextResponse.json({ error: err.message || 'Error interno' }, { status: 500 });
  }
}
