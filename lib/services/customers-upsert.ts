import { memoryCache } from '@/lib/cache/memory-cache';

export interface UpsertCustomerOrderParams {
  restaurantId?: string | null;
  name?: string | null;
  phone?: string | null;
  docType?: string | null;
  docNumber?: string | null;
  address?: string | null;
}

const GENERIC_NAMES = new Set([
  '',
  'cliente',
  'cliente general',
  'cliente sin registrar',
  'cliente salón',
  'cliente salon',
  'general',
  'mostrador',
  'sin nombre',
]);

function normalizeDigits(val: unknown): string {
  return String(val ?? '').replace(/\D/g, '').slice(0, 20);
}

/**
 * Guarda o actualiza automáticamente un cliente en la tabla `customers`
 * cuando se crea o cobra un pedido con WhatsApp o DNI/RUC.
 * Nunca lanza excepción para no bloquear la creación o cobro del pedido.
 */
export async function upsertCustomerFromOrder(
  supabase: any,
  params: UpsertCustomerOrderParams
): Promise<string | null> {
  try {
    const restaurantId = params.restaurantId;
    if (!restaurantId) return null;

    const cleanPhone = normalizeDigits(params.phone);
    const cleanDoc = normalizeDigits(params.docNumber);
    const rawName = String(params.name || '').trim();
    const isGenericName = GENERIC_NAMES.has(rawName.toLowerCase());

    // Requiere al menos WhatsApp o Documento para evitar duplicar "Cliente General"
    if (!cleanPhone && !cleanDoc) return null;

    const inferredDocType =
      String(params.docType || '').trim().toLowerCase() ||
      (cleanDoc.length === 11 ? 'ruc' : cleanDoc.length === 8 ? 'dni' : '');

    const cleanAddress = String(params.address || '').trim();
    const finalName = !isGenericName
      ? rawName
      : cleanDoc
      ? `Cliente ${cleanDoc}`
      : `Cliente ${cleanPhone}`;

    const filters: string[] = [];
    if (cleanPhone) filters.push(`phone.eq.${cleanPhone}`);
    if (cleanDoc) filters.push(`doc_number.eq.${cleanDoc}`);

    const { data: existingList } = await supabase
      .from('customers')
      .select('id, name, phone, doc_type, doc_number, address')
      .eq('restaurant_id', restaurantId)
      .or(filters.join(','))
      .limit(1);

    if (existingList && existingList.length > 0) {
      const existing = existingList[0];
      const updates: Record<string, any> = {};

      const existingIsGeneric = GENERIC_NAMES.has(String(existing.name || '').trim().toLowerCase());
      if (existingIsGeneric && !isGenericName) {
        updates.name = rawName;
      }
      if (!existing.phone && cleanPhone) {
        updates.phone = cleanPhone;
      }
      if (!existing.doc_number && cleanDoc) {
        updates.doc_number = cleanDoc;
        if (inferredDocType) updates.doc_type = inferredDocType;
      }
      if (!existing.address && cleanAddress) {
        updates.address = cleanAddress;
      }

      if (Object.keys(updates).length > 0) {
        updates.updated_at = new Date().toISOString();
        await supabase.from('customers').update(updates).eq('id', existing.id);
        memoryCache.invalidate('tenant:customers:*');
      }
      return existing.id;
    }

    const { data: inserted, error } = await supabase
      .from('customers')
      .insert({
        restaurant_id: restaurantId,
        name: finalName,
        phone: cleanPhone,
        doc_type: inferredDocType,
        doc_number: cleanDoc,
        address: cleanAddress,
        notes: '',
        updated_at: new Date().toISOString(),
      })
      .select('id')
      .single();

    if (error || !inserted) return null;

    memoryCache.invalidate('tenant:customers:*');
    return inserted.id;
  } catch {
    return null;
  }
}
