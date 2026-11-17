import { supabase } from '../config/supabase';
import type { RealtimeChannel } from '@supabase/supabase-js';

export type OpsEventType =
  | 'order_created'
  | 'order_status_updated'
  | 'order_paid'
  | 'order_cancelled'
  | 'order_delivered'
  | 'order_ready'
  | '*';

export interface OpsEventPayload {
  orderId?: string;
  tableNumber?: string | null;
  orderType?: string;
  waiterName?: string;
  status?: string;
  total?: number;
  timestamp?: number;
  [key: string]: any;
}

type OpsListener = (payload: OpsEventPayload) => void;

interface ChannelSub {
  channel: RealtimeChannel;
  refCount: number;
  listeners: Set<OpsListener>;
}

const activeSubs = new Map<string, ChannelSub>();
const localListeners = new Set<OpsListener>();

function normalizeTenant(slug?: string | null): string {
  const clean = (slug || 'quebravazo').toLowerCase().trim();
  const slugAliases: Record<string, string> = {
    acc_el_bajonero: 'el-bajonero',
    acc_arrecife_marino: 'el-arrecife',
    acc_rincon_criollo: 'el-rincon-criollo',
    acc_que_bravazo: 'quebravazo',
  };
  return slugAliases[clean] || (clean.startsWith('acc_') ? clean.replace(/^acc_/, '').replace(/_/g, '-') : clean);
}

function getChannelKey(slug?: string | null, restaurantUuid?: string | null): string {
  const clean = normalizeTenant(slug);
  const uuid = (restaurantUuid || '').toLowerCase().trim();
  return uuid ? `ops_${clean}_${uuid}` : `ops_${clean}`;
}

/**
 * Suscribe la pantalla a los eventos operativos del restaurante en tiempo real
 * (WebSocket Broadcast + Postgres Changes)
 */
export function subscribeOps(
  slug: string | null | undefined,
  restaurantUuid: string | null | undefined,
  callback: OpsListener
): () => void {
  localListeners.add(callback);

  const channelKey = getChannelKey(slug, restaurantUuid);
  let sub = activeSubs.get(channelKey);

  if (!sub) {
    const channelName = `restaurant_${channelKey}`;
    const channel = supabase.channel(channelName, {
      config: {
        broadcast: { self: true },
      },
    });

    const listeners = new Set<OpsListener>();

    // 1. Escuchar transmisiones Broadcast entre dispositivos (Mozo <-> Cocina <-> Caja)
    channel.on('broadcast', { event: 'restaurant_ops' }, (data: any) => {
      const payload = data?.payload?.payload || data?.payload || {};
      listeners.forEach((cb) => {
        try {
          cb(payload);
        } catch (e) {
          console.warn('[Realtime] Error en listener broadcast:', e);
        }
      });
    });

    // 2. Escuchar cambios directos en la tabla waiter_orders de PostgreSQL
    const uuid = (restaurantUuid || '').toLowerCase().trim();
    if (uuid && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(uuid)) {
      channel.on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'waiter_orders',
          filter: `restaurant_id=eq.${uuid}`,
        },
        (payload: any) => {
          const rec = payload.new || payload.old || {};
          const p: OpsEventPayload = {
            orderId: rec.id,
            tableNumber: rec.table_number,
            orderType: rec.order_type,
            waiterName: rec.waiter_name,
            status: rec.status,
            total: rec.total,
            timestamp: Date.now(),
            eventType: payload.eventType,
          };
          listeners.forEach((cb) => {
            try {
              cb(p);
            } catch (e) {
              console.warn('[Realtime] Error en listener postgres:', e);
            }
          });
        }
      );
    }

    channel.subscribe((status) => {
      if (status === 'SUBSCRIBED') {
        console.log(`[Realtime] Conectado exitosamente a canal ${channelName}`);
      }
    });

    sub = {
      channel,
      refCount: 1,
      listeners,
    };
    activeSubs.set(channelKey, sub);
  } else {
    sub.refCount += 1;
  }

  sub.listeners.add(callback);

  return () => {
    localListeners.delete(callback);
    if (sub) {
      sub.listeners.delete(callback);
      sub.refCount -= 1;
      if (sub.refCount <= 0) {
        sub.channel.unsubscribe();
        activeSubs.delete(channelKey);
      }
    }
  };
}

/**
 * Emite un evento en tiempo real que despierta a todos los demás dispositivos y a esta misma app
 */
export async function broadcastOpsEvent(
  slug: string | null | undefined,
  restaurantUuid: string | null | undefined,
  eventType: OpsEventType,
  payload: OpsEventPayload
): Promise<void> {
  // 1. Disparar de inmediato a listeners locales en este dispositivo (latencia 0ms)
  localListeners.forEach((cb) => {
    try {
      cb({ ...payload, _event: eventType });
    } catch {}
  });

  // 2. Transmitir por WebSocket de Supabase hacia los demás terminales (Cocina, Caja, Mozos)
  const channelKey = getChannelKey(slug, restaurantUuid);
  let sub = activeSubs.get(channelKey);

  if (!sub) {
    const channelName = `restaurant_${channelKey}`;
    const ch = supabase.channel(channelName);
    ch.subscribe(async (status) => {
      if (status === 'SUBSCRIBED') {
        try {
          await ch.send({
            type: 'broadcast',
            event: 'restaurant_ops',
            payload: { event: eventType, payload },
          });
        } catch {}
      }
    });
  } else {
    try {
      await sub.channel.send({
        type: 'broadcast',
        event: 'restaurant_ops',
        payload: { event: eventType, payload },
      });
    } catch (err) {
      console.warn('[Realtime] Error al enviar broadcast:', err);
    }
  }
}
