-- =========================================================================
-- MIGRACIÓN: IDEMPOTENCIA EN PEDIDOS DE MOZO (waiter_orders)
-- Evita pedidos duplicados ante reintentos de red o sincronización offline
-- =========================================================================

ALTER TABLE waiter_orders ADD COLUMN IF NOT EXISTS idempotency_key TEXT;

CREATE UNIQUE INDEX IF NOT EXISTS idx_waiter_orders_restaurant_idempotency
  ON waiter_orders (restaurant_id, idempotency_key)
  WHERE idempotency_key IS NOT NULL;
