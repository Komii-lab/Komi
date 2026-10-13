-- =========================================================================
-- OPTIMIZACION DE RENDIMIENTO Y REDUCCION DE CARGA EN SUPABASE
-- Script de indices compuestos y aceleracion de consultas frecuentes
-- =========================================================================

-- 1. Asegurar columna restaurant_id en waiter_orders si aun no existe
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'waiter_orders' AND column_name = 'restaurant_id'
  ) THEN
    ALTER TABLE waiter_orders ADD COLUMN restaurant_id UUID REFERENCES restaurants(id) ON DELETE CASCADE;
  END IF;
END $$;

-- 2. Indices compuestos de alta velocidad para waiter_orders (Comandas / Pedidos)
-- Acelera el polling continuo de KDS, Mesas, POS y Dashboard Administrativo
CREATE INDEX IF NOT EXISTS idx_waiter_orders_rest_created 
  ON waiter_orders(restaurant_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_waiter_orders_rest_status_archived 
  ON waiter_orders(restaurant_id, status, archived);

CREATE INDEX IF NOT EXISTS idx_waiter_orders_rest_payment_archived 
  ON waiter_orders(restaurant_id, payment_status, archived);

CREATE INDEX IF NOT EXISTS idx_waiter_orders_created_at_desc 
  ON waiter_orders(created_at DESC);

CREATE INDEX IF NOT EXISTS idx_waiter_orders_archived 
  ON waiter_orders(archived);

-- 3. Indices para Productos y Carta Digital (product_mappings)
-- Acelera el catalogo y menus activos por restaurante
CREATE INDEX IF NOT EXISTS idx_product_mappings_rest_active 
  ON product_mappings(restaurant_id, is_active);

CREATE INDEX IF NOT EXISTS idx_product_mappings_display 
  ON product_mappings(restaurant_id, display_order);

-- 4. Indices para Categorias
CREATE INDEX IF NOT EXISTS idx_categories_rest_active 
  ON categories(restaurant_id, is_active);

CREATE INDEX IF NOT EXISTS idx_categories_display 
  ON categories(restaurant_id, display_order);

-- 5. Indices para Personal (admin_users) y Configuraciones (site_settings)
CREATE INDEX IF NOT EXISTS idx_admin_users_restaurant_id 
  ON admin_users(restaurant_id);

CREATE INDEX IF NOT EXISTS idx_site_settings_key 
  ON site_settings(key);

-- 6. Analisis de tablas para actualizar estadisticas del planificador de PostgreSQL
ANALYZE waiter_orders;
ANALYZE product_mappings;
ANALYZE categories;
ANALYZE admin_users;
ANALYZE site_settings;
