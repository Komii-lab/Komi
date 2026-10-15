-- =====================================================
-- MIGRACIÓN: Permitir devoluciones en waiter_orders
-- Corrige el error "Error al procesar la devolución"
-- en Historial de Pedidos (admin, dueño, cocina, mesero, cajero).
--
-- Qué hace:
--  1. Agrega columnas notes y refund_reason (motivo de devolución).
--  2. Permite status = 'refunded' (antes solo pending/confirmed/
--     preparing/served/completed/cancelled).
--  3. Permite payment_status = 'refunded' (antes solo pending/paid).
--
-- Cómo ejecutar: Supabase Dashboard → SQL Editor → New query →
-- pegar todo este script → Run. Es idempotente (se puede correr
-- varias veces sin daño).
-- =====================================================

-- 1. Columnas para motivo / notas de devolución
ALTER TABLE public.waiter_orders ADD COLUMN IF NOT EXISTS notes TEXT DEFAULT '';
ALTER TABLE public.waiter_orders ADD COLUMN IF NOT EXISTS refund_reason TEXT DEFAULT '';

-- 2. Quitar los CHECK viejos de status / payment_status, sea cual sea
--    su nombre interno (los detecta por su definición).
DO $$
DECLARE r RECORD;
BEGIN
  FOR r IN
    SELECT conname FROM pg_constraint
    WHERE conrelid = 'public.waiter_orders'::regclass
      AND contype = 'c'
      AND (
        pg_get_constraintdef(oid) ILIKE '%payment_status%'
        OR pg_get_constraintdef(oid) ILIKE '%status%'
      )
  LOOP
    EXECUTE format('ALTER TABLE public.waiter_orders DROP CONSTRAINT %I', r.conname);
  END LOOP;
END $$;

-- 3. Recrear los CHECK ya permitiendo 'refunded'
ALTER TABLE public.waiter_orders ADD CONSTRAINT waiter_orders_status_check
  CHECK (status IN ('pending', 'confirmed', 'preparing', 'served', 'completed', 'paid', 'cancelled', 'refunded'));

ALTER TABLE public.waiter_orders ADD CONSTRAINT waiter_orders_payment_status_check
  CHECK (payment_status IN ('pending', 'paid', 'refunded', 'cancelled'));

-- 4. Índice para filtrar devoluciones rápido
CREATE INDEX IF NOT EXISTS idx_waiter_orders_refund_status ON public.waiter_orders(status, payment_status);

-- 5. Verificación: debe mostrar las columnas y los valores permitidos
SELECT column_name FROM information_schema.columns
WHERE table_schema = 'public' AND table_name = 'waiter_orders'
  AND column_name IN ('notes', 'refund_reason');
SELECT conname, pg_get_constraintdef(oid) AS definicion FROM pg_constraint
WHERE conrelid = 'public.waiter_orders'::regclass AND contype = 'c'
  AND (pg_get_constraintdef(oid) ILIKE '%refunded%');
