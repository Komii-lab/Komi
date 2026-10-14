-- =====================================================
-- MIGRACIÓN: CLIENTES (CRM) + DATOS DE CLIENTE EN PEDIDOS
-- Ejecutar en Supabase SQL Editor
-- =====================================================

-- 1. TABLA DE CLIENTES
CREATE TABLE IF NOT EXISTS customers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id UUID,
  name TEXT NOT NULL DEFAULT '',
  phone TEXT DEFAULT '',
  doc_type TEXT DEFAULT '',
  doc_number TEXT DEFAULT '',
  address TEXT DEFAULT '',
  notes TEXT DEFAULT '',
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_customers_restaurant ON customers(restaurant_id);
CREATE INDEX IF NOT EXISTS idx_customers_name ON customers(name);
CREATE INDEX IF NOT EXISTS idx_customers_phone ON customers(phone);
CREATE INDEX IF NOT EXISTS idx_customers_doc ON customers(doc_number);

-- Evitar clientes duplicados por WhatsApp o por documento (DNI/RUC) dentro del mismo restaurante
CREATE UNIQUE INDEX IF NOT EXISTS uniq_customers_restaurant_phone
  ON customers (restaurant_id, phone)
  WHERE phone IS NOT NULL AND phone <> '';

CREATE UNIQUE INDEX IF NOT EXISTS uniq_customers_restaurant_doc
  ON customers (restaurant_id, doc_number)
  WHERE doc_number IS NOT NULL AND doc_number <> '';

-- 2. DATOS DE CLIENTE EN LOS PEDIDOS (para comprobantes y CRM)
ALTER TABLE waiter_orders ADD COLUMN IF NOT EXISTS customer_phone TEXT DEFAULT '';
ALTER TABLE waiter_orders ADD COLUMN IF NOT EXISTS customer_doc TEXT DEFAULT '';
ALTER TABLE waiter_orders ADD COLUMN IF NOT EXISTS customer_doc_type TEXT DEFAULT '';
ALTER TABLE waiter_orders ADD COLUMN IF NOT EXISTS customer_id UUID;
ALTER TABLE waiter_orders ADD COLUMN IF NOT EXISTS doc_type TEXT DEFAULT '';
