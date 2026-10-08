-- =====================================================================
-- MIGRACIÓN: Enrutamiento a Cocina por Producto (KDS)
-- Permite configurar a nivel de producto individual (product_mappings):
-- 1. send_to_kitchen: Si el producto debe prepararse en Cocina (KDS)
--    o si es despacho directo de barra/almacén (Agua Cielo, papitas, snacks, etc.)
-- =====================================================================

ALTER TABLE product_mappings 
ADD COLUMN IF NOT EXISTS send_to_kitchen BOOLEAN DEFAULT true;

-- Actualizar productos típicos de barra, mostrador, golosinas y bebidas que no requieren cocina
UPDATE product_mappings 
SET send_to_kitchen = false 
WHERE LOWER(title) LIKE '%agua%' 
   OR LOWER(title) LIKE '%cielo%' 
   OR LOWER(title) LIKE '%gaseosa%' 
   OR LOWER(title) LIKE '%cerveza%' 
   OR LOWER(title) LIKE '%inca kola%' 
   OR LOWER(title) LIKE '%coca cola%' 
   OR LOWER(title) LIKE '%papitas%' 
   OR LOWER(title) LIKE '%lays%' 
   OR LOWER(title) LIKE '%cuates%' 
   OR LOWER(title) LIKE '%chifle%' 
   OR LOWER(title) LIKE '%galleta%' 
   OR LOWER(title) LIKE '%trident%' 
   OR LOWER(title) LIKE '%cigarro%' 
   OR LOWER(title) LIKE '%snack%';
