-- =====================================================
-- MIGRACIÓN: Permitir devoluciones en waiter_orders
-- Corrige el error "no acepta devolución" en Historial
-- de Pedidos (admin, cocinero, mesero, cajero).
--
-- Causa raíz:
--  1. CHECK (status IN ('pending','confirmed','preparing','served','cancelled'))
--     rechazaba status='refunded'.
--  2. CHECK (payment_status IN ('pending','paid'))
--     rechazaba payment_status='refunded'.
--  3. No existían columnas notes / refund_reason, por lo que
--     el motivo de la devolución se perdía.
-- Ejecutar en Supabase SQL Editor.
-- =====================================================

-- 1. Columnas para motivo / notas de devolución
ALTER TABLE waiter_orders ADD COLUMN IF NOT EXISTS notes TEXT DEFAULT '';
ALTER TABLE waiter_orders ADD COLUMN IF NOT EXISTS refund_reason TEXT DEFAULT '';

-- 2. Ampliar order_type (el código ya usa 'delivery' además de 'mesa'/'llevar')
DO $$
BEGIN
  -- Eliminar constraint viejo de order_type si existe (nombre puede variar)
  ALTER TABLE waiter_orders DROP CONSTRAINT IF EXISTS waiter_orders_order_type_check;
EXCEPTION WHEN OTHERS THEN NULL;
END $$;

ALTER TABLE waiter_orders
  DROP CONSTRAINT IF EXISTS waiter_orders_order_type_check;

-- Recrear permitiendo delivery (+ llevar/mesa). Si el constraint no existe, se crea.
DO $$
BEGIN
  ALTER TABLE waiter_orders ADD CONSTRAINT waiter_orders_order_type_check
    CHECK (order_type IN ('mesa', 'llevar', 'delivery'));
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- 3. Ampliar status para permitir 'refunded', 'completed' y 'paid'
--    (el frontend ya los usa: completed=archivado, paid=cobrado, refunded=devolución)
DO $$
BEGIN
  ALTER TABLE waiter_orders DROP CONSTRAINT IF EXISTS waiter_orders_status_check;
EXCEPTION WHEN OTHERS THEN NULL;
END $$;

DO $$
BEGIN
  ALTER TABLE waiter_orders ADD CONSTRAINT waiter_orders_status_check
    CHECK (status IN ('pending', 'confirmed', 'preparing', 'served', 'completed', 'paid', 'cancelled', 'refunded'));
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- 4. Ampliar payment_status para permitir 'refunded' (y 'cancelled' por consistencia)
DO $$
BEGIN
  ALTER TABLE waiter_orders DROP CONSTRAINT IF EXISTS waiter_orders_payment_status_check;
EXCEPTION WHEN OTHERS THEN NULL;
END $$;

DO $$
BEGIN
  ALTER TABLE waiter_orders ADD CONSTRAINT waiter_orders_payment_status_check
    CHECK (payment_status IN ('pending', 'paid', 'refunded', 'cancelled'));
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- 5. Ampliar payment_method (el código usa efectivo, yape, plin, tarjeta, mixto)
DO $$
BEGIN
  ALTER TABLE waiter_orders DROP CONSTRAINT IF EXISTS waiter_orders_payment_method_check;
EXCEPTION WHEN OTHERS THEN NULL;
END $$;

DO $$
BEGIN
  ALTER TABLE waiter_orders ADD CONSTRAINT waiter_orders_payment_method_check
    CHECK (payment_method IS NULL OR payment_method IN ('efectivo', 'yape', 'plin', 'tarjeta', 'mixto', 'cash', 'card', 'transferencia'));
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- 6. Índice para filtrar devoluciones rápido
CREATE INDEX IF NOT EXISTS idx_waiter_orders_refund_status ON waiter_orders(status, payment_status);
