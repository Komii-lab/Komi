// lib/realtime/restaurant-realtime.ts
"use client";

import { getBrowserSupabaseClient } from '@/lib/supabase/client';
import type { RealtimeChannel } from '@supabase/supabase-js';

export type RestaurantEventType =
  | 'order_created'
  | 'order_status_updated'
  | 'order_paid'
  | 'order_cancelled'
  | 'order_delivered'
  | 'order_item_ready';

export interface RestaurantEventPayload {
  orderId?: string;
  tableNumber?: string | null;
  orderType?: string;
  waiterName?: string;
  status?: string;
  itemTitle?: string;
  total?: number;
  timestamp?: number;
  [key: string]: any;
}

type EventListener = (payload: RestaurantEventPayload) => void;

interface ChannelSubscription {
  channel: RealtimeChannel;
  refCount: number;
  listeners: Map<RestaurantEventType | '*', Set<EventListener>>;
}

const activeSubscriptions = new Map<string, ChannelSubscription>();

function normalizeTenant(tenantIdOrSlug?: string | null): string {
  const clean = (tenantIdOrSlug || 'quebravazo').toLowerCase().trim();
  const slugAliases: Record<string, string> = {
    acc_el_bajonero: 'el-bajonero',
    acc_arrecife_marino: 'el-arrecife',
    acc_rincon_criollo: 'el-rincon-criollo',
    acc_que_bravazo: 'quebravazo',
  };
  return slugAliases[clean] || (clean.startsWith('acc_') ? clean.replace(/^acc_/, '').replace(/_/g, '-') : clean);
}

/**
 * Obtiene o crea el canal de Supabase Realtime para un restaurante
 */
function getOrCreateChannel(tenantSlug: string): ChannelSubscription | null {
  const supabase = getBrowserSupabaseClient();
  if (!supabase) return null;

  const channelKey = `ops_${tenantSlug}`;
  let sub = activeSubscriptions.get(channelKey);

  if (sub) {
    sub.refCount += 1;
    return sub;
  }

  const listeners = new Map<RestaurantEventType | '*', Set<EventListener>>();
  const notifyListeners = (eventType: RestaurantEventType, payload: RestaurantEventPayload) => {
    const specific = listeners.get(eventType);
    if (specific) {
      specific.forEach((cb) => {
        try {
          cb(payload);
        } catch (e) {
          console.error('[Realtime] Error in event listener:', e);
        }
      });
    }

    const wildcard = listeners.get('*');
    if (wildcard) {
      wildcard.forEach((cb) => {
        try {
          cb({ ...payload, _event: eventType });
        } catch (e) {
          console.error('[Realtime] Error in wildcard listener:', e);
        }
      });
    }
  };

  const channel = supabase.channel(`restaurant_${channelKey}`, {
    config: {
      broadcast: { self: false },
    },
  });

  // 1. Escuchar mensajes Broadcast enviados por otros dispositivos
  channel.on('broadcast', { event: 'restaurant_ops' }, (eventData: any) => {
    const { event, payload } = eventData?.payload || {};
    if (event) {
      notifyListeners(event, payload || {});
    }
  });

  // 2. Escuchar cambios directos en la tabla waiter_orders de Supabase (Postgres Changes)
  channel.on(
    'postgres_changes',
    {
      event: '*',
      schema: 'public',
      table: 'waiter_orders',
    },
    (payload: any) => {
      const eventType = payload.eventType; // 'INSERT' | 'UPDATE' | 'DELETE'
      const record = payload.new || payload.old || {};
      
      let mappedEvent: RestaurantEventType = 'order_status_updated';
      if (eventType === 'INSERT') {
        mappedEvent = 'order_created';
      } else if (eventType === 'UPDATE') {
        if (record.payment_status === 'paid') {
          mappedEvent = 'order_paid';
        } else if (record.status === 'cancelled') {
          mappedEvent = 'order_cancelled';
        } else {
          mappedEvent = 'order_status_updated';
        }
      }

      notifyListeners(mappedEvent, {
        orderId: record.id,
        tableNumber: record.table_number,
        orderType: record.order_type,
        waiterName: record.waiter_name,
        status: record.status,
        total: record.total,
        timestamp: Date.now(),
        dbRecord: record,
      });
    }
  );

  channel.subscribe((status) => {
    if (status === 'SUBSCRIBED') {
      console.log(`[Realtime] Conectado a la sala en tiempo real: ${channelKey}`);
    } else if (status === 'CHANNEL_ERROR') {
      console.warn(`[Realtime] Error en canal ${channelKey}, usando fallback local`);
    }
  });

  sub = {
    channel,
    refCount: 1,
    listeners,
  };

  activeSubscriptions.set(channelKey, sub);
  return sub;
}

/**
 * Suscribe un componente a eventos en tiempo real entre meseros, cocineros y cajeros.
 */
export function subscribeToRestaurantOps(
  tenantIdOrSlug: string | undefined | null,
  event: RestaurantEventType | '*',
  callback: EventListener
): () => void {
  if (typeof window === 'undefined') return () => {};

  const cleanTenant = normalizeTenant(tenantIdOrSlug);
  const sub = getOrCreateChannel(cleanTenant);

  // Escucha local para eventos emitidos en la misma ventana o pestañas de la misma máquina
  const handleLocalDom = (e: Event) => {
    const custom = e as CustomEvent;
    if (custom.detail) {
      const { event: localEvent, payload } = custom.detail;
      if (event === '*' || event === localEvent) {
        callback(payload);
      }
    }
  };

  const handleStorageSync = (e: StorageEvent) => {
    if (e.key === `komi_realtime_ops_${cleanTenant}` && e.newValue) {
      try {
        const { event: storedEvent, payload } = JSON.parse(e.newValue);
        if (event === '*' || event === storedEvent) {
          callback(payload);
        }
      } catch {}
    }
  };

  window.addEventListener('komi_realtime_event', handleLocalDom);
  window.addEventListener('storage', handleStorageSync);

  if (sub) {
    if (!sub.listeners.has(event)) {
      sub.listeners.set(event, new Set());
    }
    sub.listeners.get(event)!.add(callback);
  }

  return () => {
    window.removeEventListener('komi_realtime_event', handleLocalDom);
    window.removeEventListener('storage', handleStorageSync);

    if (sub) {
      sub.listeners.get(event)?.delete(callback);
      sub.refCount -= 1;
      if (sub.refCount <= 0) {
        const channelKey = `ops_${cleanTenant}`;
        sub.channel.unsubscribe();
        activeSubscriptions.delete(channelKey);
      }
    }
  };
}

/**
 * Emite un evento en tiempo real a TODOS los dispositivos conectados del restaurante
 * (teléfonos de mozos, pantalla KDS de cocina, caja/POS).
 */
export async function broadcastRestaurantEvent(
  tenantIdOrSlug: string | undefined | null,
  event: RestaurantEventType,
  payload: RestaurantEventPayload = {}
): Promise<void> {
  if (typeof window === 'undefined') return;

  const cleanTenant = normalizeTenant(tenantIdOrSlug);
  const timestamp = Date.now();
  const enrichedPayload = { ...payload, timestamp };

  // 1. Notificar inmediatamente la ventana actual (0ms)
  try {
    window.dispatchEvent(
      new CustomEvent('komi_realtime_event', {
        detail: { event, payload: enrichedPayload },
      })
    );
  } catch {}

  // 2. Notificar otras pestañas en la misma máquina por localStorage
  try {
    localStorage.setItem(
      `komi_realtime_ops_${cleanTenant}`,
      JSON.stringify({ event, payload: enrichedPayload, t: timestamp })
    );
  } catch {}

  // 3. Notificar a todos los dispositivos externos mediante WebSocket de Supabase
  try {
    const sub = getOrCreateChannel(cleanTenant);
    if (sub?.channel) {
      await sub.channel.send({
        type: 'broadcast',
        event: 'restaurant_ops',
        payload: {
          event,
          payload: enrichedPayload,
        },
      });
    }
  } catch (err) {
    console.warn('[Realtime] Error enviando broadcast:', err);
  }
}
