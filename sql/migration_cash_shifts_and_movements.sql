-- =========================================================================
-- MIGRACIÓN: NORMALIZACIÓN RELACIONAL DEL MÓDULO DE CAJA (100% IDEMPOTENTE)
-- Crea tablas normalizadas para turnos y movimientos de caja.
-- Si las tablas ya existían previamente, asegura todas las columnas requeridas
-- para evitar errores como ERROR: 42703 (column does not exist).
-- =========================================================================

-- 1. TABLA DE TURNOS DE CAJA (cash_shifts)
CREATE TABLE IF NOT EXISTS cash_shifts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id UUID NOT NULL REFERENCES restaurants(id) ON DELETE CASCADE,
  cashier_id UUID REFERENCES admin_users(id) ON DELETE SET NULL,
  cashier_name TEXT NOT NULL DEFAULT 'Cajero',
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'closed')),
  opened_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  closed_at TIMESTAMPTZ,
  initial_amount NUMERIC(10,2) NOT NULL DEFAULT 0,
  initial_yape_amount NUMERIC(10,2) NOT NULL DEFAULT 0,
  final_cash_expected NUMERIC(10,2),
  final_cash_real NUMERIC(10,2),
  final_yape_expected NUMERIC(10,2),
  final_yape_real NUMERIC(10,2),
  cash_difference NUMERIC(10,2),
  yape_difference NUMERIC(10,2),
  total_sales NUMERIC(10,2) DEFAULT 0,
  total_cash_sales NUMERIC(10,2) DEFAULT 0,
  total_yape_sales NUMERIC(10,2) DEFAULT 0,
  total_egresos NUMERIC(10,2) DEFAULT 0,
  total_ingresos NUMERIC(10,2) DEFAULT 0,
  total_adelantos NUMERIC(10,2) DEFAULT 0,
  notes TEXT DEFAULT '',
  closing_notes TEXT DEFAULT '',
  metadata JSONB DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Asegurar columnas en cash_shifts por si la tabla ya existía
ALTER TABLE cash_shifts ADD COLUMN IF NOT EXISTS restaurant_id UUID REFERENCES restaurants(id) ON DELETE CASCADE;
ALTER TABLE cash_shifts ADD COLUMN IF NOT EXISTS cashier_id UUID REFERENCES admin_users(id) ON DELETE SET NULL;
ALTER TABLE cash_shifts ADD COLUMN IF NOT EXISTS cashier_name TEXT NOT NULL DEFAULT 'Cajero';
ALTER TABLE cash_shifts ADD COLUMN IF NOT EXISTS status TEXT NOT NULL DEFAULT 'open';
ALTER TABLE cash_shifts ADD COLUMN IF NOT EXISTS opened_at TIMESTAMPTZ NOT NULL DEFAULT now();
ALTER TABLE cash_shifts ADD COLUMN IF NOT EXISTS closed_at TIMESTAMPTZ;
ALTER TABLE cash_shifts ADD COLUMN IF NOT EXISTS initial_amount NUMERIC(10,2) NOT NULL DEFAULT 0;
ALTER TABLE cash_shifts ADD COLUMN IF NOT EXISTS initial_yape_amount NUMERIC(10,2) NOT NULL DEFAULT 0;
ALTER TABLE cash_shifts ADD COLUMN IF NOT EXISTS final_cash_expected NUMERIC(10,2);
ALTER TABLE cash_shifts ADD COLUMN IF NOT EXISTS final_cash_real NUMERIC(10,2);
ALTER TABLE cash_shifts ADD COLUMN IF NOT EXISTS final_yape_expected NUMERIC(10,2);
ALTER TABLE cash_shifts ADD COLUMN IF NOT EXISTS final_yape_real NUMERIC(10,2);
ALTER TABLE cash_shifts ADD COLUMN IF NOT EXISTS cash_difference NUMERIC(10,2);
ALTER TABLE cash_shifts ADD COLUMN IF NOT EXISTS yape_difference NUMERIC(10,2);
ALTER TABLE cash_shifts ADD COLUMN IF NOT EXISTS total_sales NUMERIC(10,2) DEFAULT 0;
ALTER TABLE cash_shifts ADD COLUMN IF NOT EXISTS total_cash_sales NUMERIC(10,2) DEFAULT 0;
ALTER TABLE cash_shifts ADD COLUMN IF NOT EXISTS total_yape_sales NUMERIC(10,2) DEFAULT 0;
ALTER TABLE cash_shifts ADD COLUMN IF NOT EXISTS total_egresos NUMERIC(10,2) DEFAULT 0;
ALTER TABLE cash_shifts ADD COLUMN IF NOT EXISTS total_ingresos NUMERIC(10,2) DEFAULT 0;
ALTER TABLE cash_shifts ADD COLUMN IF NOT EXISTS total_adelantos NUMERIC(10,2) DEFAULT 0;
ALTER TABLE cash_shifts ADD COLUMN IF NOT EXISTS notes TEXT DEFAULT '';
ALTER TABLE cash_shifts ADD COLUMN IF NOT EXISTS closing_notes TEXT DEFAULT '';
ALTER TABLE cash_shifts ADD COLUMN IF NOT EXISTS metadata JSONB DEFAULT '{}'::jsonb;
ALTER TABLE cash_shifts ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ NOT NULL DEFAULT now();
ALTER TABLE cash_shifts ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT now();

-- 2. TABLA DE MOVIMIENTOS DE CAJA (cash_movements)
CREATE TABLE IF NOT EXISTS cash_movements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  shift_id UUID REFERENCES cash_shifts(id) ON DELETE CASCADE,
  restaurant_id UUID NOT NULL REFERENCES restaurants(id) ON DELETE CASCADE,
  order_id UUID REFERENCES waiter_orders(id) ON DELETE SET NULL,
  type TEXT NOT NULL CHECK (type IN ('ingreso', 'egreso', 'adelanto', 'venta')),
  amount NUMERIC(10,2) NOT NULL DEFAULT 0,
  payment_method TEXT DEFAULT 'efectivo',
  category TEXT DEFAULT 'Otro',
  description TEXT NOT NULL DEFAULT '',
  receipt_type TEXT DEFAULT 'Sin comprobante',
  receipt_number TEXT DEFAULT '',
  responsible TEXT NOT NULL DEFAULT 'Cajero',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Asegurar columnas en cash_movements por si la tabla ya existía
ALTER TABLE cash_movements ADD COLUMN IF NOT EXISTS shift_id UUID REFERENCES cash_shifts(id) ON DELETE CASCADE;
ALTER TABLE cash_movements ADD COLUMN IF NOT EXISTS restaurant_id UUID REFERENCES restaurants(id) ON DELETE CASCADE;
ALTER TABLE cash_movements ADD COLUMN IF NOT EXISTS order_id UUID REFERENCES waiter_orders(id) ON DELETE SET NULL;
ALTER TABLE cash_movements ADD COLUMN IF NOT EXISTS type TEXT NOT NULL DEFAULT 'ingreso';
ALTER TABLE cash_movements ADD COLUMN IF NOT EXISTS amount NUMERIC(10,2) NOT NULL DEFAULT 0;
ALTER TABLE cash_movements ADD COLUMN IF NOT EXISTS payment_method TEXT DEFAULT 'efectivo';
ALTER TABLE cash_movements ADD COLUMN IF NOT EXISTS category TEXT DEFAULT 'Otro';
ALTER TABLE cash_movements ADD COLUMN IF NOT EXISTS description TEXT NOT NULL DEFAULT '';
ALTER TABLE cash_movements ADD COLUMN IF NOT EXISTS receipt_type TEXT DEFAULT 'Sin comprobante';
ALTER TABLE cash_movements ADD COLUMN IF NOT EXISTS receipt_number TEXT DEFAULT '';
ALTER TABLE cash_movements ADD COLUMN IF NOT EXISTS responsible TEXT NOT NULL DEFAULT 'Cajero';
ALTER TABLE cash_movements ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ NOT NULL DEFAULT now();

-- Ajustar constraint de tipo en cash_movements para permitir 'venta'
DO $$
BEGIN
  ALTER TABLE cash_movements DROP CONSTRAINT IF EXISTS cash_movements_type_check;
  ALTER TABLE cash_movements ADD CONSTRAINT cash_movements_type_check 
    CHECK (type IN ('ingreso', 'egreso', 'adelanto', 'venta'));
EXCEPTION
  WHEN OTHERS THEN
    NULL;
END $$;

-- 3. ÍNDICES DE RENDIMIENTO PARA CAJA
CREATE INDEX IF NOT EXISTS idx_cash_shifts_restaurant_status 
  ON cash_shifts(restaurant_id, status);

CREATE INDEX IF NOT EXISTS idx_cash_shifts_opened_at 
  ON cash_shifts(restaurant_id, opened_at DESC);

CREATE INDEX IF NOT EXISTS idx_cash_movements_shift_id 
  ON cash_movements(shift_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_cash_movements_restaurant 
  ON cash_movements(restaurant_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_cash_movements_order 
  ON cash_movements(order_id);
