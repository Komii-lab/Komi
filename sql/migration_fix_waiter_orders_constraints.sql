-- =========================================================================
-- MIGRACIÓN: Actualizar restricciones CHECK en waiter_orders de forma idempotente
-- Permite:
--   - order_type: 'mesa', 'llevar', 'delivery'
--   - payment_method: 'efectivo', 'yape', 'plin', 'tarjeta', 'transferencia', 'mixto'
--   - payment_status: 'pending', 'paid', 'refunded', 'cancelled'
-- =========================================================================

DO $$
DECLARE
  r RECORD;
BEGIN
  IF to_regclass('public.waiter_orders') IS NOT NULL THEN
    FOR r IN
      SELECT conname
      FROM pg_constraint
      WHERE conrelid = 'public.waiter_orders'::regclass
        AND contype = 'c'
        AND (
          pg_get_constraintdef(oid) ILIKE '%order_type%'
          OR pg_get_constraintdef(oid) ILIKE '%payment_method%'
          OR pg_get_constraintdef(oid) ILIKE '%payment_status%'
        )
    LOOP
      EXECUTE format('ALTER TABLE public.waiter_orders DROP CONSTRAINT IF EXISTS %I', r.conname);
    END LOOP;
  END IF;
END $$;

ALTER TABLE public.waiter_orders DROP CONSTRAINT IF EXISTS waiter_orders_order_type_check;
ALTER TABLE public.waiter_orders DROP CONSTRAINT IF EXISTS waiter_orders_payment_method_check;
ALTER TABLE public.waiter_orders DROP CONSTRAINT IF EXISTS waiter_orders_payment_status_check;

ALTER TABLE public.waiter_orders
  ADD CONSTRAINT waiter_orders_order_type_check
  CHECK (order_type IN ('mesa', 'llevar', 'delivery'));

ALTER TABLE public.waiter_orders
  ADD CONSTRAINT waiter_orders_payment_method_check
  CHECK (payment_method IN ('efectivo', 'yape', 'plin', 'tarjeta', 'transferencia', 'mixto'));

ALTER TABLE public.waiter_orders
  ADD CONSTRAINT waiter_orders_payment_status_check
  CHECK (payment_status IN ('pending', 'paid', 'refunded', 'cancelled'));
