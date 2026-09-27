import { createAdminClient } from '@/lib/supabase/server';

export type DocumentType = 'dni' | 'ruc';

export interface DocumentResult {
  type: DocumentType;
  number: string;
  name: string;
  address?: string;
  ubigeo?: string;
  distrito?: string;
  provincia?: string;
  departamento?: string;
  estado?: string;     // ej: "ACTIVO" (solo RUC)
  condicion?: string;  // ej: "HABIDO" (solo RUC)
  isMock?: boolean;
  cached?: boolean;
}

// Caché en memoria de consultas reales exitosas (30 días de TTL)
const inMemoryCache = new Map<string, { result: DocumentResult; cachedAt: number }>();
const CACHE_TTL_MS = 30 * 24 * 60 * 60 * 1000;

/**
 * Consulta un DNI (8 dígitos) o RUC (11 dígitos).
 * Soporta Caché en memoria + Supabase, Mock Simulator automático y Proveedor Real (APIsPerú / Decolecta).
 */
export async function queryDocument(type: DocumentType, number: string): Promise<DocumentResult> {
  const cleanNumber = number.trim().replace(/\D/g, '');

  // 1. Validaciones de formato
  if (type === 'dni' && cleanNumber.length !== 8) {
    throw new Error('El DNI debe tener exactamente 8 dígitos numéricos.');
  }
  if (type === 'ruc' && cleanNumber.length !== 11) {
    throw new Error('El RUC debe tener exactamente 11 dígitos numéricos.');
  }

  const cacheKey = `${type}:${cleanNumber}`;

  // 2. Verificar caché en memoria (descartar mocks anteriores)
  const memCached = inMemoryCache.get(cacheKey);
  if (memCached && !memCached.result.isMock && Date.now() - memCached.cachedAt < CACHE_TTL_MS) {
    return { ...memCached.result, cached: true };
  }

  // 3. Verificar caché en Supabase (descartar mocks anteriores)
  try {
    const supabase = createAdminClient();
    const { data: dbCached } = await supabase
      .from('document_lookups')
      .select('result, cached_at')
      .eq('key', cacheKey)
      .maybeSingle();

    if (dbCached && dbCached.result && !dbCached.result.isMock) {
      const age = Date.now() - new Date(dbCached.cached_at).getTime();
      if (age < CACHE_TTL_MS) {
        inMemoryCache.set(cacheKey, { result: dbCached.result, cachedAt: Date.now() });
        return { ...dbCached.result, cached: true };
      }
    }
  } catch {
    // Si la tabla no existe o falla Supabase, continuamos sin romper el flujo
  }

  // 4. Proveedor configurado o Proveedor Público Oficial de Perú (apis.net.pe)
  const apiToken = process.env.DNI_RUC_API_TOKEN;
  const apiBase = process.env.DNI_RUC_API_BASE || 'https://dniruc.apisperu.com/api/v1';

  // Timeout controller
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 9000);

  try {
    let raw: any = null;

    if (apiToken) {
      // Usar proveedor privado con token (APIsPerú / Decolecta)
      const url = `${apiBase}/${type}/${cleanNumber}?token=${encodeURIComponent(apiToken)}`;
      const res = await fetch(url, {
        signal: controller.signal,
        headers: { Accept: 'application/json' },
      });

      if (res.ok) {
        raw = await res.json();
      } else if (res.status === 404) {
        throw new Error(`El ${type.toUpperCase()} no fue encontrado en el padrón oficial (Perú).`);
      }
    }

    // Si no hay token o falló el proveedor privado, consultar endpoint directo de Perú (apis.net.pe)
    if (!raw) {
      const publicUrl = `https://api.apis.net.pe/v1/${type}?numero=${cleanNumber}`;
      const res = await fetch(publicUrl, {
        signal: controller.signal,
        headers: { Accept: 'application/json' },
      });

      if (res.ok) {
        const text = await res.text();
        if (text && text.trim() !== 'Not Found') {
          try {
            raw = JSON.parse(text);
          } catch {
            raw = null;
          }
        }
      }
    }

    // Si ambos proveedores fallaron o no lo encontraron
    if (
      !raw ||
      raw.success === false ||
      raw.message === 'Not Found' ||
      raw === 'Not Found' ||
      (typeof raw.message === 'string' && raw.message.toLowerCase().includes('no se encontraron'))
    ) {
      throw new Error(`El ${type.toUpperCase()} ${cleanNumber} no fue encontrado en el padrón oficial de ${type === 'dni' ? 'RENIEC' : 'SUNAT'} (Perú). Verifica los datos o regístralo manualmente.`);
    }

    let result: DocumentResult;

    if (type === 'dni') {
      const namesFirst = [raw.nombres, raw.apellidoPaterno || raw.apellido_paterno, raw.apellidoMaterno || raw.apellido_materno]
        .filter(Boolean)
        .join(' ')
        .trim();

      const fullName =
        namesFirst ||
        raw.nombreCompleto ||
        raw.nombre_completo ||
        raw.nombre ||
        [raw.apellidoPaterno || raw.apellido_paterno, raw.apellidoMaterno || raw.apellido_materno, raw.nombres]
          .filter(Boolean)
          .join(' ')
          .trim();

      if (!fullName) {
        throw new Error('No se encontraron nombres asociados al DNI en el padrón de RENIEC.');
      }

      result = {
        type: 'dni',
        number: cleanNumber,
        name: fullName.trim(),
        address: raw.direccion || raw.domicilio || '',
        ubigeo: raw.ubigeo || '',
        distrito: raw.distrito || '',
        provincia: raw.provincia || '',
        departamento: raw.departamento || '',
        isMock: false,
      };
    } else {
      const razonSocial = raw.nombre || raw.razonSocial || raw.razon_social;
      if (!razonSocial) {
        throw new Error('No se encontró razón social asociada al RUC en el padrón de SUNAT.');
      }

      result = {
        type: 'ruc',
        number: cleanNumber,
        name: razonSocial.trim(),
        address: raw.direccion || raw.domicilioFiscal || raw.direccion_completa || '',
        ubigeo: raw.ubigeo || raw.ubigeo_sunat || '',
        distrito: raw.distrito || '',
        provincia: raw.provincia || '',
        departamento: raw.departamento || '',
        estado: (raw.estado || 'ACTIVO').toUpperCase(),
        condicion: (raw.condicion || 'HABIDO').toUpperCase(),
        isMock: false,
      };
    }

    // 6. Guardar en caché
    inMemoryCache.set(cacheKey, { result, cachedAt: Date.now() });

    try {
      const supabase = createAdminClient();
      await supabase.from('document_lookups').upsert({
        key: cacheKey,
        type,
        number: cleanNumber,
        result,
        cached_at: new Date().toISOString(),
      });
    } catch {
      // Ignorar si falla la persistencia en tabla
    }

    return result;
  } catch (err: unknown) {
    if (err instanceof Error && err.name === 'AbortError') {
      throw new Error('Tiempo de espera agotado al consultar RENIEC/SUNAT (Timeout). Por favor intenta de nuevo.');
    }
    throw err;
  } finally {
    clearTimeout(timeoutId);
  }
}
