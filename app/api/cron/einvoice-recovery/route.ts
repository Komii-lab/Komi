import crypto from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/server';
import { getStatus, DOCUMENT_STATUS } from '@/lib/sunat/sunat-client';
import { parseCdr } from '@/lib/sunat/cdr-parser';
import { getSunatSettings } from '@/lib/services/billing.service';
import { DOCUMENT_TYPES, DocumentType } from '@/lib/sunat/types';

export const dynamic = 'force-dynamic';

/**
 * Cron de recuperación asíncrona de comprobantes SUNAT en Komi.com.
 *
 * Busca comprobantes que hayan quedado en estado 'SENDING', 'pending' o 'ERROR'
 * con más de 3 minutos de antigüedad, y consulta a billConsultService (getStatusCdr)
 * para recuperar la constancia de recepción (CDR) sin quemar correlativos ni duplicar.
 */
export async function GET(req: NextRequest) {
  return handleRecovery(req);
}

export async function POST(req: NextRequest) {
  return handleRecovery(req);
}

async function handleRecovery(req: NextRequest) {
  const authHeader = req.headers.get('authorization');
  const cronSecret = process.env.CRON_SECRET;

  if (!cronSecret || !authHeader) {
    return NextResponse.json({ ok: false, error: 'No autorizado' }, { status: 401 });
  }

  const provided = Buffer.from(authHeader, 'utf8');
  const expected = Buffer.from(`Bearer ${cronSecret}`, 'utf8');
  if (provided.length !== expected.length || !crypto.timingSafeEqual(provided, expected)) {
    return NextResponse.json({ ok: false, error: 'No autorizado' }, { status: 401 });
  }

  const startedAt = Date.now();
  const supabase = createAdminClient();

  // Ventana de tiempo: entre 7 días atrás y 3 minutos atrás
  const threeMinutesAgo = new Date(Date.now() - 3 * 60 * 1000).toISOString();
  const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();

  try {
    // 1. Consultar comprobantes candidatos en Supabase
    const { data: candidates, error } = await supabase
      .from('issued_invoices')
      .select('*')
      .in('doc_type', ['BOLETA', 'FACTURA'])
      .gte('created_at', sevenDaysAgo)
      .lte('created_at', threeMinutesAgo)
      .limit(50);

    if (error) {
      return NextResponse.json({ ok: false, error: error.message }, { status: 500 });
    }

    const pendingInvoices = (candidates || []).filter((inv: any) => {
      const status = (inv.sunat_status || inv.payload?.sunatStatus || '').toUpperCase();
      return status === 'SENDING' || status === 'PENDING' || status === 'ERROR';
    });

    if (pendingInvoices.length === 0) {
      return NextResponse.json({
        ok: true,
        message: 'No hay comprobantes pendientes de recuperación.',
        inspected: candidates?.length || 0,
        recovered: 0,
        durationMs: Date.now() - startedAt,
      });
    }

    const results: Array<{ id: string; formattedNumber: string; status: string; message: string }> = [];

    // Cache local de configuraciones para evitar lecturas repetidas
    const settingsCache = new Map<string, any>();

    for (const inv of pendingInvoices) {
      const restaurantId = inv.restaurant_id;
      let settings = settingsCache.get(restaurantId || 'default');

      if (!settings) {
        let slug = 'quebravazo';
        if (restaurantId) {
          const { data: rest } = await supabase
            .from('restaurants')
            .select('slug')
            .eq('id', restaurantId)
            .maybeSingle();
          if (rest?.slug) slug = rest.slug;
        }

        settings = await getSunatSettings(slug);
        settingsCache.set(restaurantId || 'default', settings);
      }

      const ruc = settings?.ruc || process.env.SUNAT_EMISOR_RUC || '';
      const solUser = settings?.solUser || process.env.SUNAT_SOL_USER || '';
      const solPassword = settings?.solPassword || process.env.SUNAT_SOL_PASSWORD || '';
      const billingMode =
        settings?.billingMode === 'production' || settings?.billingMode === 'produccion'
          ? 'produccion'
          : settings?.billingMode === 'beta'
          ? 'beta'
          : 'mock';

      // En ambiente mock no consultamos a SUNAT
      if (billingMode === 'mock' || !ruc || !solUser || !solPassword) {
        continue;
      }

      // SUNAT no soporta getStatusCdr en beta
      if (billingMode === 'beta') {
        continue;
      }

      const docTypeCode: DocumentType =
        inv.doc_type === 'FACTURA' ? DOCUMENT_TYPES.FACTURA : DOCUMENT_TYPES.BOLETA;
      const fullSolUser = solUser.startsWith(ruc) ? solUser : `${ruc}${solUser}`;

      try {
        const statusResult = await getStatus(
          billingMode,
          ruc,
          docTypeCode,
          inv.formatted_number,
          { solUser: fullSolUser, solPassword }
        );

        if (statusResult.statusCode === DOCUMENT_STATUS.ACCEPTED && statusResult.cdrXml) {
          const cdr = parseCdr(statusResult.cdrXml);

          const updatedPayload = {
            ...(inv.payload || {}),
            sunatStatus: 'ACEPTADO',
            sunatDescription: cdr.description || 'Comprobante recuperado y aceptado por SUNAT.',
            cdrXml: statusResult.cdrXml,
            cdrB64: statusResult.cdrB64,
            recoveredAt: new Date().toISOString(),
          };

          // Intentar actualizar con columnas extendidas o solo payload
          const updateData: Record<string, any> = {
            payload: updatedPayload,
          };
          if ('sunat_status' in inv) updateData.sunat_status = 'ACEPTADO';
          if ('cdr_xml' in inv) updateData.cdr_xml = statusResult.cdrXml;
          if ('cdr_b64' in inv) updateData.cdr_b64 = statusResult.cdrB64;
          if ('sunat_description' in inv) updateData.sunat_description = cdr.description;

          await supabase.from('issued_invoices').update(updateData).eq('id', inv.id);

          results.push({
            id: inv.id,
            formattedNumber: inv.formatted_number,
            status: 'ACEPTADO',
            message: 'Constancia CDR recuperada exitosamente.',
          });
        } else if (statusResult.statusCode === DOCUMENT_STATUS.REJECTED) {
          await supabase
            .from('issued_invoices')
            .update({
              payload: { ...(inv.payload || {}), sunatStatus: 'RECHAZADO' },
            })
            .eq('id', inv.id);

          results.push({
            id: inv.id,
            formattedNumber: inv.formatted_number,
            status: 'RECHAZADO',
            message: 'Comprobante rechazado por SUNAT.',
          });
        }
      } catch (err: any) {
        results.push({
          id: inv.id,
          formattedNumber: inv.formatted_number,
          status: 'ERROR',
          message: err?.message || 'Error al consultar estado en SUNAT',
        });
      }
    }

    return NextResponse.json({
      ok: true,
      inspected: pendingInvoices.length,
      recovered: results.filter((r) => r.status === 'ACEPTADO').length,
      details: results,
      durationMs: Date.now() - startedAt,
    });
  } catch (err: any) {
    return NextResponse.json({ ok: false, error: err?.message }, { status: 500 });
  }
}
